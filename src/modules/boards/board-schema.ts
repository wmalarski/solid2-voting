import { applySqliteMigrations, type SqliteMigration } from "../../integrations/sqlite/migrations";
import { INVITE_SCHEMA_STATEMENTS } from "../invites/invite-schema";
import { PARTICIPANT_SCHEMA_STATEMENTS } from "../participants/participant-schema";
import { TASK_SCHEMA_STATEMENTS } from "../tasks/task-schema";
import { VOTE_SCHEMA_STATEMENTS } from "../votes/vote-schema";

const BOARD_TABLE_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS board (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    active_task_id TEXT,
    version INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
];

// Keep schema changes in ordered migrations. The DO only stores SQL through
// the domain repository functions, so a future Drizzle migration can replace
// them and these migrations without touching the command logic.
const BOARD_MIGRATIONS: readonly SqliteMigration[] = [
  {
    version: 1,
    statements: [
      ...BOARD_TABLE_STATEMENTS,
      ...PARTICIPANT_SCHEMA_STATEMENTS,
      ...TASK_SCHEMA_STATEMENTS,
      ...VOTE_SCHEMA_STATEMENTS,
      ...INVITE_SCHEMA_STATEMENTS,
    ],
  },
];

export function initializeBoardSchema(sql: SqlStorage): void {
  applySqliteMigrations(sql, BOARD_MIGRATIONS);
}
