export const PARTICIPANT_SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS participants (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    last_active INTEGER NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS participants_user_id_idx ON participants(user_id)",
];
