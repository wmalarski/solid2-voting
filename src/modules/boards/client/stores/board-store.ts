import {
  createEffect,
  createMemo,
  createProjection,
  createSignal,
  createStore,
  onSettled,
  reconcile,
} from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { ApiError, getErrorMessage, isAbortError } from "~/integrations/api-client";
import { DONE_TASK_STATUS, TODO_TASK_STATUS, type Task } from "~/modules/tasks/contract";
import type { Participant } from "~/modules/participants/contract";
import type { FibonacciValue, Vote } from "~/modules/votes/contract";
import {
  boardSnapshotSchema,
  type Board,
  type BoardAction,
  type BoardSnapshot,
} from "../../contract";

type BoardCommandResult = { ok: true; snapshot: BoardSnapshot } | { ok: false; error: string };
import { fetchBoard, performBoardAction } from "../board-api";

const RECONNECT_BASE_MS = 500;
const RECONNECT_MAX_MS = 10_000;
const MAX_RECONNECT_EXPONENT = 5;
const EMPTY_VOTES: Vote[] = [];

type ConnectionStatus =
  | "loading"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error"
  | "deleted";

type BoardState = {
  board: Board | null;
  tasks: Task[];
  participants: Participant[];
  votes: Vote[];
  version: number;
  status: ConnectionStatus;
  error: string | null;
  errorCode: string | null;
  actionError: string | null;
  pendingActions: number;
};

const serverMessageSchema = v.variant("type", [
  v.object({ type: v.literal("snapshot"), snapshot: boardSnapshotSchema }),
  v.object({ type: v.literal("board_deleted"), boardId: v.string() }),
]);

type ServerMessage = v.InferOutput<typeof serverMessageSchema>;

function parseServerMessage(value: unknown): ServerMessage | null {
  if (typeof value !== "string") {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(value) as unknown;
  } catch {
    return null;
  }
  const result = v.safeParse(serverMessageSchema, parsed);
  return result.success ? result.output : null;
}

export function createBoardStore(boardId: () => string, onDeleted?: (boardId: string) => void) {
  const [state, setState] = createStore<BoardState>({
    board: null,
    tasks: [],
    participants: [],
    votes: [],
    version: -1,
    status: "loading",
    error: null,
    errorCode: null,
    actionError: null,
    pendingActions: 0,
  });

  const [retryKey, setRetryKey] = createSignal(0);
  let disposed = false;
  // Synchronous guard: reactive state writes are only committed on flush.
  let actionInFlight = false;

  const readyTasks = createProjection<Task[]>(() => {
    const activeTaskId = state.board?.activeTaskId ?? null;
    return state.tasks.filter(
      (task) => task.status === TODO_TASK_STATUS && task.id !== activeTaskId,
    );
  }, []);

  const finishedTasks = createProjection<Task[]>(() => {
    const activeTaskId = state.board?.activeTaskId ?? null;
    return state.tasks.filter(
      (task) => task.status === DONE_TASK_STATUS && task.id !== activeTaskId,
    );
  }, []);

  const votesByTask = createMemo(
    () => {
      const grouped = new Map<string, Vote[]>();
      for (const vote of state.votes) {
        const taskVotes = grouped.get(vote.taskId);
        if (taskVotes) {
          taskVotes.push(vote);
        } else {
          grouped.set(vote.taskId, [vote]);
        }
      }
      return grouped;
    },
    { name: "votesByTask" },
  );

  const activeTask = createMemo<Task | null>(
    () => {
      const activeTaskId = state.board?.activeTaskId;
      if (!activeTaskId) {
        return null;
      }
      return state.tasks.find((task) => task.id === activeTaskId) ?? null;
    },
    { name: "activeTask" },
  );

  const canMutate = createMemo(() => state.status === "connected" && state.pendingActions === 0, {
    name: "canMutate",
  });

  const applySnapshot = (snapshot: BoardSnapshot) => {
    if (disposed) {
      return;
    }
    setState((draft) => {
      if (draft.status === "deleted") {
        return;
      }
      if (draft.board !== null && snapshot.version < draft.version) {
        return;
      }
      if (draft.board === null) {
        draft.board = snapshot.board;
      } else {
        reconcile(snapshot.board)(draft.board);
      }
      reconcile(snapshot.tasks, "id")(draft.tasks);
      reconcile(snapshot.participants, "id")(draft.participants);
      reconcile(snapshot.votes, "id")(draft.votes);
      draft.version = snapshot.version;
      draft.error = null;
      draft.errorCode = null;
    });
  };

  const connect = (resolvedBoardId: string): (() => void) => {
    const controller = new AbortController();
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let localStopped = false;
    let attempts = 0;

    const cleanup = () => {
      localStopped = true;
      controller.abort();
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (socket !== null) {
        const current = socket;
        socket = null;
        try {
          current.close(1000);
        } catch {
          // The socket was already closed.
        }
      }
    };

    const markDeleted = (deletedBoardId: string) => {
      if (disposed || localStopped) {
        return;
      }
      setState((draft) => {
        draft.status = "deleted";
        draft.board = null;
        draft.tasks = [];
        draft.participants = [];
        draft.votes = [];
        draft.actionError = null;
      });
      cleanup();
      onDeleted?.(deletedBoardId);
    };

    const scheduleReconnect = () => {
      if (localStopped || disposed) {
        return;
      }
      const delay = Math.min(
        RECONNECT_MAX_MS,
        RECONNECT_BASE_MS * 2 ** Math.min(attempts, MAX_RECONNECT_EXPONENT),
      );
      attempts += 1;
      const jitter = Math.floor(Math.random() * delay * 0.5);
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        openSocket();
      }, delay + jitter);
    };

    const openSocket = () => {
      if (localStopped || disposed) {
        return;
      }
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${protocol}//${window.location.host}/api/boards/${encodeURIComponent(resolvedBoardId)}/ws`;
      const current = new WebSocket(url);
      socket = current;

      current.addEventListener("open", () => {
        if (localStopped || socket !== current) {
          return;
        }
        attempts = 0;
        setState((draft) => {
          draft.status = "connected";
          draft.error = null;
          draft.errorCode = null;
        });
      });

      current.addEventListener("message", (event) => {
        if (localStopped || socket !== current) {
          return;
        }
        const message = parseServerMessage(event.data);
        if (!message) {
          return;
        }
        if (message.type === "snapshot") {
          applySnapshot(message.snapshot);
          return;
        }
        if (message.boardId === resolvedBoardId) {
          markDeleted(message.boardId);
        }
      });

      current.addEventListener("close", () => {
        if (localStopped || socket !== current) {
          return;
        }
        socket = null;
        setState((draft) => {
          if (draft.status !== "deleted") {
            draft.status = "reconnecting";
          }
        });
        scheduleReconnect();
      });

      current.addEventListener("error", () => {
        // A close event follows and schedules the reconnection.
      });
    };

    const load = async () => {
      try {
        const snapshot = await fetchBoard(resolvedBoardId, controller.signal);
        if (localStopped || disposed) {
          return;
        }
        applySnapshot(snapshot);
        setState((draft) => {
          draft.status = "connecting";
        });
        openSocket();
      } catch (error) {
        if (localStopped || disposed || isAbortError(error)) {
          return;
        }
        setState((draft) => {
          draft.status = "error";
          draft.error = getErrorMessage(error);
          draft.errorCode = error instanceof ApiError ? error.code : "network_error";
        });
      }
    };

    void load();
    return cleanup;
  };

  createEffect(
    () => [boardId(), retryKey()] as const,
    ([resolvedBoardId]) => connect(resolvedBoardId),
  );

  onSettled(() => () => {
    disposed = true;
  });

  const reload = () => {
    if (disposed) {
      return;
    }
    setState((draft) => {
      draft.status = "loading";
      draft.error = null;
      draft.errorCode = null;
    });
    setRetryKey((key) => key + 1);
  };

  const runAction = async (action: BoardAction): Promise<BoardCommandResult> => {
    if (disposed || state.status !== "connected") {
      return { ok: false, error: m.error_board_not_connected() };
    }
    if (actionInFlight || state.pendingActions > 0) {
      return { ok: false, error: m.error_action_in_progress() };
    }
    actionInFlight = true;
    setState((draft) => {
      draft.pendingActions += 1;
      draft.actionError = null;
    });
    try {
      const snapshot = await performBoardAction(boardId(), action);
      applySnapshot(snapshot);
      return { ok: true, snapshot };
    } catch (error) {
      const message = getErrorMessage(error);
      if (!disposed) {
        setState((draft) => {
          draft.actionError = message;
        });
      }
      return { ok: false, error: message };
    } finally {
      actionInFlight = false;
      if (!disposed) {
        setState((draft) => {
          draft.pendingActions = Math.max(0, draft.pendingActions - 1);
        });
      }
    }
  };

  return {
    state,
    readyTasks,
    finishedTasks,
    activeTask,
    canMutate,
    reload,
    votesForTask: (taskId: string): Vote[] => votesByTask().get(taskId) ?? EMPTY_VOTES,
    addTasks: (texts: string[]) => runAction({ type: "addTasks", texts }),
    updateTask: (taskId: string, text: string) =>
      runAction({ type: "updateTask", taskId, patch: { text } }),
    deleteTask: (taskId: string) => runAction({ type: "deleteTask", taskId }),
    setActiveTask: (taskId: string) => runAction({ type: "setActiveTask", taskId }),
    retakeTask: (taskId: string) => runAction({ type: "retakeTask", taskId }),
    castVote: (taskId: string, value: FibonacciValue) =>
      runAction({ type: "castVote", taskId, value }),
    markTaskDone: (taskId: string) => runAction({ type: "markTaskDone", taskId }),
    resetVotes: (taskId: string) => runAction({ type: "resetVotes", taskId }),
    moveTaskToReady: (taskId: string) => runAction({ type: "moveTaskToReady", taskId }),
    finishTask: (taskId: string, estimate: FibonacciValue) =>
      runAction({ type: "finishTask", taskId, estimate }),
  };
}
