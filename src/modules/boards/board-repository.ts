import type { Board } from "./board-types";

type BoardRow = {
  id: string;
  title: string;
  owner_id: string;
  active_task_id: string | null;
  version: number;
  created_at: number;
};

function mapBoard(row: BoardRow): Board {
  return {
    id: row.id,
    title: row.title,
    ownerId: row.owner_id,
    activeTaskId: row.active_task_id,
    version: row.version,
    createdAt: row.created_at,
  };
}

export function getBoard(sql: SqlStorage): Board | null {
  const row = sql.exec<BoardRow>("SELECT * FROM board LIMIT 1").toArray()[0];
  return row ? mapBoard(row) : null;
}

export function insertBoard(sql: SqlStorage, board: Board): void {
  sql.exec(
    `INSERT INTO board (id, title, owner_id, active_task_id, version, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    board.id,
    board.title,
    board.ownerId,
    board.activeTaskId,
    board.version,
    board.createdAt,
  );
}

export function updateBoardTitle(sql: SqlStorage, title: string): void {
  sql.exec("UPDATE board SET title = ?", title);
}

export function updateBoardActiveTask(sql: SqlStorage, taskId: string | null): void {
  sql.exec("UPDATE board SET active_task_id = ?", taskId);
}

export function incrementBoardVersion(sql: SqlStorage): number {
  const row = sql
    .exec<{ version: number }>("UPDATE board SET version = version + 1 RETURNING version")
    .one();
  return row.version;
}

export function deleteBoardRow(sql: SqlStorage): void {
  sql.exec("DELETE FROM board");
}
