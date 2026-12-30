import { HttpResponse } from "msw";
import { createRoot, flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { m } from "~/paraglide/messages.js";
import type { BoardSnapshot } from "../../contract";
import { BOARD_ID, boardSnapshotMock } from "~/modules/boards/tests/mocks";
import {
  boardActionsHandler,
  boardSocketHandler,
  getBoardHandler,
} from "~/modules/boards/tests/handlers";
import { participantMock } from "~/modules/participants/tests/mocks";
import { taskMock } from "~/modules/tasks/tests/mocks";
import { worker } from "~/test/msw";
import { createBoardStore } from "./board-store";

function makeSnapshot(version: number, overrides: Partial<BoardSnapshot> = {}): BoardSnapshot {
  return boardSnapshotMock({
    version,
    tasks: [taskMock({ text: "Task one" })],
    participants: [participantMock()],
    ...overrides,
  });
}

function setupBoardServer(snapshot: BoardSnapshot) {
  const connections: {
    send: (payload: unknown) => void;
    close: () => void;
  }[] = [];
  worker.use(
    getBoardHandler(snapshot),
    boardSocketHandler((connection) => {
      connections.push(connection);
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
        tasks: [taskMock({ text: "Updated task", status: "done" })],
        participants: [participantMock({ lastActive: 2, online: true })],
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
        participants: [participantMock({ lastActive: 2, online: true })],
      });
      connections[0]?.send({ type: "snapshot", snapshot: presence });
      await vi.waitFor(() => {
        expect(store.state.participants[0]?.online).toBe(true);
      });
    } finally {
      dispose();
    }
  });

  it("rejects overlapping actions while an action is pending", async () => {
    setupBoardServer(makeSnapshot(1));
    let resolveAction: (response: Response) => void = () => {};
    const actionResponse = new Promise<Response>((resolve) => {
      resolveAction = resolve;
    });
    const actions: unknown[] = [];
    worker.use(
      boardActionsHandler(BOARD_ID, (action) => {
        actions.push(action);
        return actionResponse;
      }),
    );

    let dispose = () => {};
    const store = createRoot((rootDispose) => {
      dispose = rootDispose;
      return createBoardStore(() => BOARD_ID);
    });

    try {
      await vi.waitFor(() => {
        expect(store.state.status).toBe("connected");
      });

      const first = store.addTasks(["Task one"]);
      const second = await store.addTasks(["Task two"]);
      expect(second).toEqual({ ok: false, error: m.error_action_in_progress() });
      flush();
      expect(store.state.pendingActions).toBe(1);
      await vi.waitFor(() => {
        expect(actions).toEqual([{ type: "addTasks", texts: ["Task one"] }]);
      });

      resolveAction(HttpResponse.json(makeSnapshot(2)));
      const firstResult = await first;
      expect(firstResult.ok).toBe(true);
      flush();
      expect(store.state.pendingActions).toBe(0);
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
