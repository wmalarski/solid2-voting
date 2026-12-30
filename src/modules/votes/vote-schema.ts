export const VOTE_SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS votes (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    vote INTEGER NOT NULL,
    UNIQUE (task_id, participant_id)
  )`,
  "CREATE INDEX IF NOT EXISTS votes_task_id_idx ON votes(task_id)",
  "CREATE INDEX IF NOT EXISTS votes_participant_id_idx ON votes(participant_id)",
];
