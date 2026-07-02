import { schema as s } from "jazz-tools";
import { DONE_TASK_STATUS, TODO_TASK_STATUS } from "./constants";

const BOARDS_TABLE = "boards";
const TASKS_TABLE = "tasks";
const PARTICIPANTS_TABLE = "participants";

const schema = {
  votes: s.table({
    vote: s.int(),
    participantId: s.ref(PARTICIPANTS_TABLE),
    taskId: s.ref(TASKS_TABLE),
  }),
  [PARTICIPANTS_TABLE]: s.table({
    name: s.string(),
    boardId: s.ref(BOARDS_TABLE),
    lastActive: s.timestamp(),
    userId: s.string(),
  }),
  [TASKS_TABLE]: s.table({
    text: s.string(),
    estimate: s.int().optional(),
    status: s.enum(DONE_TASK_STATUS, TODO_TASK_STATUS),
    boardId: s.ref(BOARDS_TABLE),
  }),
  [BOARDS_TABLE]: s.table({
    title: s.string(),
    activeTaskId: s.ref(TASKS_TABLE).optional(),
    ownerId: s.string(),
  }),
  invites: s.table({
    hash: s.string(),
    validTo: s.timestamp(),
    boardId: s.ref(BOARDS_TABLE),
  }),
};

type AppSchema = s.Schema<typeof schema>;
export const app: s.App<AppSchema> = s.defineApp(schema);

export type BoardInstance = s.RowOf<typeof app.boards>;
export type TaskInstance = s.RowOf<typeof app.tasks>;
export type ParticipantInstance = s.RowOf<typeof app.participants>;
export type InvitesInstance = s.RowOf<typeof app.invites>;
export type VoteInstance = s.RowOf<typeof app.votes>;
