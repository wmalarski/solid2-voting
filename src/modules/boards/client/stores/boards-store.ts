import { createStore, onSettled, reconcile } from "solid-js";
import { getErrorMessage, isAbortError } from "~/integrations/api-client";
import { joinBoardWithInvite } from "~/modules/invites/client/invite-api";
import type { Board, BoardSummary, CreateBoardCommand, RenameBoardCommand } from "../../contract";
import { toBoardSummary } from "../../contract";
import {
  createBoardRequest,
  deleteBoardRequest,
  fetchBoards,
  renameBoardRequest,
} from "../board-api";

type BoardsState = {
  boards: BoardSummary[];
  status: "loading" | "ready" | "error";
  error: string | null;
};

export function createBoardsStore() {
  const [state, setState] = createStore<BoardsState>({
    boards: [],
    status: "loading",
    error: null,
  });

  let disposed = false;
  let activeController: AbortController | null = null;
  let loadRequestId = 0;

  const load = async () => {
    const requestId = ++loadRequestId;
    activeController?.abort();
    const controller = new AbortController();
    activeController = controller;

    try {
      const boards = await fetchBoards(controller.signal);
      if (disposed || requestId !== loadRequestId) {
        return;
      }
      setState((draft) => {
        reconcile(boards, "id")(draft.boards);
        draft.status = "ready";
        draft.error = null;
      });
    } catch (error) {
      if (disposed || requestId !== loadRequestId || isAbortError(error)) {
        return;
      }
      setState((draft) => {
        draft.status = "error";
        draft.error = getErrorMessage(error);
      });
    } finally {
      if (activeController === controller) {
        activeController = null;
      }
    }
  };

  const refresh = async () => {
    setState((draft) => {
      draft.status = "loading";
      draft.error = null;
    });
    await load();
  };

  const invalidateLoad = () => {
    loadRequestId += 1;
    activeController?.abort();
    activeController = null;
  };

  const upsertBoard = (board: Board) => {
    invalidateLoad();
    const summary = toBoardSummary(board);
    setState((draft) => {
      const next = draft.boards.filter((candidate) => candidate.id !== summary.id);
      next.push(summary);
      reconcile(next, "id")(draft.boards);
      draft.status = "ready";
      draft.error = null;
    });
  };

  const removeBoard = (boardId: string) => {
    invalidateLoad();
    setState((draft) => {
      reconcile(
        draft.boards.filter((candidate) => candidate.id !== boardId),
        "id",
      )(draft.boards);
      draft.status = "ready";
      draft.error = null;
    });
  };

  onSettled(() => {
    void load();
    return () => {
      disposed = true;
      loadRequestId += 1;
      activeController?.abort();
      activeController = null;
    };
  });

  return {
    state,
    refresh,
    removeBoard,
    createBoard: async (input: CreateBoardCommand): Promise<string> => {
      const result = await createBoardRequest(input);
      upsertBoard(result.snapshot.board);
      return result.boardId;
    },
    renameBoard: async (boardId: string, input: RenameBoardCommand): Promise<void> => {
      const snapshot = await renameBoardRequest(boardId, input);
      upsertBoard(snapshot.board);
    },
    deleteBoard: async (boardId: string): Promise<void> => {
      await deleteBoardRequest(boardId);
      removeBoard(boardId);
    },
    joinBoard: async (boardId: string, token: string, name: string): Promise<void> => {
      const snapshot = await joinBoardWithInvite(boardId, token, name);
      upsertBoard(snapshot.board);
    },
  };
}
