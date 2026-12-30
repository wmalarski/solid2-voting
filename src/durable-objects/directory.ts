import { DurableObject } from "cloudflare:workers";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS boards (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS memberships (
    user_id TEXT NOT NULL,
    board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, board_id)
  )`,
  "CREATE INDEX IF NOT EXISTS memberships_user_id_idx ON memberships(user_id)",
];

export class Directory extends DurableObject<Env> {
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
    return { ok: row.value === 1, name: "Directory" };
  }
}
