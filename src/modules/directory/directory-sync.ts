import type { Board, BoardSummary } from "../boards/board-types";
import { toBoardSummary } from "../boards/board-types";

const DIRECTORY_INSTANCE_NAME = "directory";

export async function listUserBoards(
  ctx: ExecutionContext,
  userId: string,
): Promise<BoardSummary[]> {
  return ctx.exports.Directory.getByName(DIRECTORY_INSTANCE_NAME).listBoards(userId);
}

export async function syncDirectoryForUser(
  ctx: ExecutionContext,
  userId: string,
  board: Board,
): Promise<void> {
  try {
    await ctx.exports.Directory.getByName(DIRECTORY_INSTANCE_NAME).syncBoardForUser(
      userId,
      toBoardSummary(board),
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        message: "directory sync failed",
        boardId: board.id,
        userId,
        error: error instanceof Error ? error.message : String(error),
      }),
    );
  }
}

export async function removeDirectoryBoard(ctx: ExecutionContext, boardId: string): Promise<void> {
  try {
    await ctx.exports.Directory.getByName(DIRECTORY_INSTANCE_NAME).deleteBoard(boardId);
  } catch (error) {
    console.error(
      JSON.stringify({
        message: "directory removal failed",
        boardId,
        error: error instanceof Error ? error.message : String(error),
      }),
    );
  }
}
