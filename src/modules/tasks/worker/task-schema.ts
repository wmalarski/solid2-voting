export const TASK_SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL,
    estimate INTEGER,
    status TEXT NOT NULL CHECK (status IN ('todo', 'done')),
    position INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS tasks_status_position_idx ON tasks(status, position)",
];
