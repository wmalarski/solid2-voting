import type { Task, TaskStatus } from "../contract";

type TaskRow = {
  id: string;
  text: string;
  estimate: number | null;
  status: TaskStatus;
  position: number;
  created_at: number;
};

function mapTask(row: TaskRow): Task {
  return {
    id: row.id,
    text: row.text,
    estimate: row.estimate,
    status: row.status,
    position: row.position,
    createdAt: row.created_at,
  };
}

export function listTasks(sql: SqlStorage): Task[] {
  return sql
    .exec<TaskRow>("SELECT * FROM tasks ORDER BY position ASC, created_at ASC, id ASC")
    .toArray()
    .map(mapTask);
}

export function getTask(sql: SqlStorage, id: string): Task | null {
  const row = sql.exec<TaskRow>("SELECT * FROM tasks WHERE id = ?", id).toArray()[0];
  return row ? mapTask(row) : null;
}

export function nextTaskPosition(sql: SqlStorage): number {
  const row = sql
    .exec<{ position: number }>("SELECT COALESCE(MAX(position), -1) + 1 AS position FROM tasks")
    .one();
  return row.position;
}

export function insertTask(sql: SqlStorage, task: Task): void {
  sql.exec(
    `INSERT INTO tasks (id, text, estimate, status, position, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    task.id,
    task.text,
    task.estimate,
    task.status,
    task.position,
    task.createdAt,
  );
}

export function updateTaskText(sql: SqlStorage, id: string, text: string): void {
  sql.exec("UPDATE tasks SET text = ? WHERE id = ?", text, id);
}

export function updateTaskStatus(sql: SqlStorage, id: string, status: TaskStatus): void {
  sql.exec("UPDATE tasks SET status = ? WHERE id = ?", status, id);
}

export function updateTaskEstimate(sql: SqlStorage, id: string, estimate: number | null): void {
  sql.exec("UPDATE tasks SET estimate = ? WHERE id = ?", estimate, id);
}

export function deleteTask(sql: SqlStorage, id: string): void {
  sql.exec("DELETE FROM tasks WHERE id = ?", id);
}

export function deleteAllTasks(sql: SqlStorage): void {
  sql.exec("DELETE FROM tasks");
}
