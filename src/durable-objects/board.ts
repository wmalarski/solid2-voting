import { DurableObject } from "cloudflare:workers";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS board (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    active_task_id TEXT,
    version INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS participants (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    last_active INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL,
    estimate INTEGER,
    status TEXT NOT NULL CHECK (status IN ('todo', 'done')),
    position INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS votes (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    vote INTEGER NOT NULL,
    UNIQUE (task_id, participant_id)
  )`,
  `CREATE TABLE IF NOT EXISTS invites (
    id TEXT PRIMARY KEY,
    hash TEXT NOT NULL UNIQUE,
    valid_to INTEGER,
    max_uses INTEGER,
    uses INTEGER NOT NULL DEFAULT 0,
    revoked_at INTEGER,
    created_at INTEGER NOT NULL,
    created_by TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS votes_task_id_idx ON votes(task_id)",
  "CREATE INDEX IF NOT EXISTS votes_participant_id_idx ON votes(participant_id)",
  "CREATE INDEX IF NOT EXISTS participants_user_id_idx ON participants(user_id)",
  "CREATE INDEX IF NOT EXISTS tasks_status_position_idx ON tasks(status, position)",
];

export class Board extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      const sql = ctx.storage.sql;
      sql.exec("PRAGMA foreign_keys = ON");
      for (const statement of SCHEMA) {
        sql.exec(statement);
      }
    });
  }

  ping() {
    const row = this.ctx.storage.sql.exec<{ value: number }>("SELECT 1 AS value").one();
    return { ok: row.value === 1, name: "Board" };
  }
}
