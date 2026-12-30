import { createRoot, flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { BoardSnapshot } from "../../contract";
import { createBoardStore } from "./board-store";

const BOARD_ID = "11111111-1111-4111-8111-111111111111";

type Listener = (event: Event) => void;

class FakeWebSocket {
  static readonly instances: FakeWebSocket[] = [];

  readonly url: string;
  closed = false;
  private listeners = new Map<string, Listener[]>();

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  addEventListener(type: string, listener: Listener): void {
    const current = this.listeners.get(type) ?? [];
    current.push(listener);
    this.listeners.set(type, current);
  }

  close(): void {
    this.closed = true;
  }

  emitOpen(): void {
    this.emit("open", new Event("open"));
  }

  emitMessage(payload: unknown): void {
    this.emit("message", new MessageEvent("message", { data: JSON.stringify(payload) }));
  }

  emitClose(): void {
    this.emit("close", new Event("close"));
  }

  private emit(type: string, event: Event): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }
}

function makeSnapshot(version: number, overrides?: Partial<BoardSnapshot>): BoardSnapshot {
  return {
    board: {
      id: BOARD_ID,
      title: "Board",
      ownerId: "22222222-2222-4222-8222-222222222222",
      activeTaskId: null,
      version,
      createdAt: 1,
    },
    tasks: [
      {
        id: "task-1",
        text: "Task one",
        estimate: null,
        status: "todo",
        position: 0,
        createdAt: 1,
      },
    ],
    participants: [
      {
        id: "participant-1",
        userId: "22222222-2222-4222-8222-222222222222",
        name: "Ada",
        lastActive: 1,
        online: false,
      },
    ],
    votes: [],
    version,
    ...overrides,
  };
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") {
    return input;
  }
  if (input instanceof URL) {
    return input.href;
  }
  return input.url;
}

function stubBoardFetch(snapshot: BoardSnapshot) {
  const fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(async (input) => {
    const url = requestUrl(input);
    if (url === `/api/boards/${BOARD_ID}`) {
      return Response.json(snapshot);
    }
    return Response.json({ error: { code: "not_found", message: "Not found" } }, { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("WebSocket", FakeWebSocket);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  FakeWebSocket.instances.length = 0;
});

describe("createBoardStore", () => {
  it("loads a snapshot, applies newer and presence snapshots, and ignores stale ones", async () => {
    const initial = makeSnapshot(1);
    stubBoardFetch(initial);

    let dispose = () => {};
    const store = createRoot((rootDispose) => {
      dispose = rootDispose;
      return createBoardStore(() => BOARD_ID);
    });

    try {
      await vi.waitFor(() => {
        expect(store.state.board?.id).toBe(BOARD_ID);
        expect(FakeWebSocket.instances).toHaveLength(1);
      });
      expect(store.readyTasks).toHaveLength(1);

      const socket = FakeWebSocket.instances[0];
      expect(socket?.url).toContain(`/api/boards/${BOARD_ID}/ws`);
      socket?.emitOpen();
      flush();
      expect(store.state.status).toBe("connected");

      const updated = makeSnapshot(2, {
        tasks: [
          {
            id: "task-1",
            text: "Updated task",
            estimate: null,
            status: "done",
            position: 0,
            createdAt: 1,
          },
        ],
        participants: [
          {
            id: "participant-1",
            userId: "22222222-2222-4222-8222-222222222222",
            name: "Ada",
            lastActive: 2,
            online: true,
          },
        ],
      });
      socket?.emitMessage({ type: "snapshot", snapshot: updated });
      flush();
      expect(store.state.version).toBe(2);
      expect(store.state.tasks[0]?.text).toBe("Updated task");
      expect(store.finishedTasks).toHaveLength(1);
      expect(store.readyTasks).toHaveLength(0);

      socket?.emitMessage({ type: "snapshot", snapshot: initial });
      flush();
      expect(store.state.version).toBe(2);
      expect(store.state.tasks[0]?.text).toBe("Updated task");

      const presence = makeSnapshot(2, {
        participants: [
          {
            id: "participant-1",
            userId: "22222222-2222-4222-8222-222222222222",
            name: "Ada",
            lastActive: 2,
            online: true,
          },
        ],
      });
      socket?.emitMessage({ type: "snapshot", snapshot: presence });
      flush();
      expect(store.state.participants[0]?.online).toBe(true);
    } finally {
      dispose();
    }
  });

  it("reconnects after a socket closes and delivers a fresh snapshot", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    stubBoardFetch(makeSnapshot(1));

    let dispose = () => {};
    const store = createRoot((rootDispose) => {
      dispose = rootDispose;
      return createBoardStore(() => BOARD_ID);
    });

    try {
      await vi.waitFor(() => {
        expect(FakeWebSocket.instances).toHaveLength(1);
      });
      const firstSocket = FakeWebSocket.instances[0];
      firstSocket?.emitOpen();
      flush();
      expect(store.state.status).toBe("connected");

      firstSocket?.emitClose();
      flush();
      expect(store.state.status).toBe("reconnecting");

      await vi.waitFor(
        () => {
          expect(FakeWebSocket.instances).toHaveLength(2);
        },
        { timeout: 2000 },
      );
      const secondSocket = FakeWebSocket.instances[1];
      secondSocket?.emitOpen();
      flush();
      expect(store.state.status).toBe("connected");

      secondSocket?.emitMessage({ type: "snapshot", snapshot: makeSnapshot(3) });
      flush();
      expect(store.state.version).toBe(3);
    } finally {
      dispose();
    }
  });
});
