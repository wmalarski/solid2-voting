import { ws } from "msw";
import { createRoot, flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { BoardSnapshot } from "../../contract";
import { jsonResponse } from "~/test/browser-support";
import { mockApi, worker } from "~/test/msw";
import { createBoardStore } from "./board-store";

const BOARD_ID = "11111111-1111-4111-8111-111111111111";
const BOARD_SOCKET_PATH = /\/api\/boards\/[^/]+\/ws$/;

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

function setupBoardServer(snapshot: BoardSnapshot) {
  const connections: {
    send: (payload: unknown) => void;
    close: () => void;
  }[] = [];
  mockApi(({ url, method }) => {
    if (url === `/api/boards/${BOARD_ID}` && method === "GET") {
      return jsonResponse(snapshot);
    }
    return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
  });
  worker.use(
    ws.link(BOARD_SOCKET_PATH).addEventListener("connection", ({ client }) => {
      connections.push({
        send: (payload) => client.send(JSON.stringify(payload)),
        close: () => client.close(1000),
      });
    }),
  );
  return { connections };
}

async function settleMessages(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flush();
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createBoardStore", () => {
  it("loads a snapshot, applies newer and presence snapshots, and ignores stale ones", async () => {
    const initial = makeSnapshot(1);
    const { connections } = setupBoardServer(initial);

    let dispose = () => {};
    const store = createRoot((rootDispose) => {
      dispose = rootDispose;
      return createBoardStore(() => BOARD_ID);
    });

    try {
      await vi.waitFor(() => {
        expect(store.state.board?.id).toBe(BOARD_ID);
        expect(connections).toHaveLength(1);
      });
      expect(store.readyTasks).toHaveLength(1);

      await vi.waitFor(() => {
        expect(store.state.status).toBe("connected");
      });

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
      connections[0]?.send({ type: "snapshot", snapshot: updated });
      await vi.waitFor(() => {
        expect(store.state.version).toBe(2);
      });
      expect(store.state.tasks[0]?.text).toBe("Updated task");
      expect(store.finishedTasks).toHaveLength(1);
      expect(store.readyTasks).toHaveLength(0);

      connections[0]?.send({ type: "snapshot", snapshot: initial });
      await settleMessages();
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
      connections[0]?.send({ type: "snapshot", snapshot: presence });
      await vi.waitFor(() => {
        expect(store.state.participants[0]?.online).toBe(true);
      });
    } finally {
      dispose();
    }
  });

  it("reconnects after a socket closes and delivers a fresh snapshot", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { connections } = setupBoardServer(makeSnapshot(1));

    let dispose = () => {};
    const store = createRoot((rootDispose) => {
      dispose = rootDispose;
      return createBoardStore(() => BOARD_ID);
    });

    try {
      await vi.waitFor(() => {
        expect(connections).toHaveLength(1);
        expect(store.state.status).toBe("connected");
      });

      connections[0]?.close();
      await vi.waitFor(() => {
        expect(store.state.status).toBe("reconnecting");
      });

      await vi.waitFor(
        () => {
          expect(connections).toHaveLength(2);
        },
        { timeout: 2000 },
      );
      await vi.waitFor(() => {
        expect(store.state.status).toBe("connected");
      });

      connections[1]?.send({ type: "snapshot", snapshot: makeSnapshot(3) });
      await vi.waitFor(() => {
        expect(store.state.version).toBe(3);
      });
    } finally {
      dispose();
    }
  });
});
