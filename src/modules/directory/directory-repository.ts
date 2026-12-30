import type { BoardSummary } from "../boards/board-types";

type BoardSummaryRow = {
  id: string;
  title: string;
  owner_id: string;
  created_at: number;
};

export function listBoards(sql: SqlStorage, userId: string): BoardSummary[] {
  return sql
    .exec<BoardSummaryRow>(
      `SELECT boards.id, boards.title, boards.owner_id, boards.created_at
       FROM boards
       INNER JOIN memberships ON memberships.board_id = boards.id
       WHERE memberships.user_id = ?
       ORDER BY boards.created_at ASC, boards.id ASC`,
      userId,
    )
    .toArray()
    .map((row) => ({
      id: row.id,
      title: row.title,
      ownerId: row.owner_id,
      createdAt: row.created_at,
    }));
}

export function upsertBoard(sql: SqlStorage, board: BoardSummary): void {
  sql.exec(
    `INSERT INTO boards (id, title, owner_id, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       owner_id = excluded.owner_id,
       created_at = excluded.created_at`,
    board.id,
    board.title,
    board.ownerId,
    board.createdAt,
  );
}

export function renameBoard(sql: SqlStorage, boardId: string, title: string): void {
  sql.exec("UPDATE boards SET title = ? WHERE id = ?", title, boardId);
}

export function addMembership(
  sql: SqlStorage,
  userId: string,
  boardId: string,
  joinedAt: number,
): void {
  sql.exec(
    `INSERT INTO memberships (user_id, board_id, joined_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id, board_id) DO NOTHING`,
    userId,
    boardId,
    joinedAt,
  );
}

export function removeMembership(sql: SqlStorage, userId: string, boardId: string): void {
  sql.exec("DELETE FROM memberships WHERE user_id = ? AND board_id = ?", userId, boardId);
}

export function deleteBoard(sql: SqlStorage, boardId: string): void {
  sql.exec("DELETE FROM memberships WHERE board_id = ?", boardId);
  sql.exec("DELETE FROM boards WHERE id = ?", boardId);
}
