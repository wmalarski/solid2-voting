import { createStore, onCleanup, reconcile, refresh } from "solid-js";
import { joinBoardWithInvite } from "~/modules/invites/client/invite-api";
import type { Board, BoardSummary, CreateBoardCommand, RenameBoardCommand } from "../../contract";
import { toBoardSummary } from "../../contract";
import {
  createBoardRequest,
  deleteBoardRequest,
  fetchBoards,
  renameBoardRequest,
} from "../board-api";

export function createBoardsStore() {
  let lastBoards: BoardSummary[] = [];
  let mutationVersion = 0;

  const [boards, setBoards] = createStore(
    async () => {
      const version = mutationVersion;
      const controller = new AbortController();
      onCleanup(() => controller.abort());

      const next = await fetchBoards(controller.signal);
      if (version !== mutationVersion) {
        return lastBoards;
      }
      lastBoards = next;
      return next;
    },
    [] as BoardSummary[],
    { key: "id", name: "boards" },
  );

  const upsertBoard = (board: Board) => {
    mutationVersion += 1;
    const summary = toBoardSummary(board);
    const next = lastBoards.filter((candidate) => candidate.id !== summary.id);
    next.push(summary);
    lastBoards = next;
    setBoards((draft) => {
      reconcile(next, "id")(draft);
    });
  };

  const removeBoard = (boardId: string) => {
    mutationVersion += 1;
    const next = lastBoards.filter((candidate) => candidate.id !== boardId);
    lastBoards = next;
    setBoards((draft) => {
      reconcile(next, "id")(draft);
    });
  };

  return {
    boards,
    refresh: () => refresh(boards),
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
