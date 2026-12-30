import {
  applySqliteMigrations,
  type SqliteMigration,
} from "../../../integrations/sqlite/migrations";

const DIRECTORY_MIGRATIONS: readonly SqliteMigration[] = [
  {
    version: 1,
    statements: [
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
    ],
  },
];

export function initializeDirectorySchema(sql: SqlStorage): void {
  applySqliteMigrations(sql, DIRECTORY_MIGRATIONS);
}
