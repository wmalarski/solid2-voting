import { schema as s } from "jazz-tools";
import { DONE_TASK_STATUS, TODO_TASK_STATUS } from "./constants";

const BOARDS_TABLE = "boards";
const TASKS_TABLE = "tasks";
const PARTICIPANTS_TABLE = "participants";

export const schema = s.defineSchema({
  votes: s.table(
    {
      vote: s.int(),
      participantId: s.uuid(),
      taskId: s.uuid(),
    },
    {
      participant: s.rel(PARTICIPANTS_TABLE, "participantId"),
      task: s.rel(TASKS_TABLE, "taskId"),
    },
  ),
  [PARTICIPANTS_TABLE]: s.table(
    {
      name: s.string(),
      boardId: s.uuid(),
      lastActive: s.timestamp(),
      userId: s.string(),
    },
    {
      board: s.rel(BOARDS_TABLE, "boardId"),
    },
  ),
  [TASKS_TABLE]: s.table(
    {
      text: s.string(),
      estimate: s.int().optional(),
      status: s.enum(DONE_TASK_STATUS, TODO_TASK_STATUS),
      boardId: s.uuid(),
    },
    {
      board: s.rel(BOARDS_TABLE, "boardId"),
      votesViaTask: s.reverse("votes", "task"),
    },
  ),
  [BOARDS_TABLE]: s.table(
    {
      title: s.string(),
      activeTaskId: s.uuid().optional(),
      ownerId: s.string(),
    },
    {
      activeTask: s.rel(TASKS_TABLE, "activeTaskId"),
    },
  ),
  invites: s.table(
    {
      hash: s.string(),
      validTo: s.timestamp(),
      boardId: s.uuid(),
    },
    {
      board: s.rel(BOARDS_TABLE, "boardId"),
    },
  ),
});

const { definePermissions } = schema;

export const permissions = definePermissions({
  votes: { read: true, insert: true, update: true, delete: true },
  [PARTICIPANTS_TABLE]: { read: true, insert: true, update: true, delete: true },
  [TASKS_TABLE]: { read: true, insert: true, update: true, delete: true },
  [BOARDS_TABLE]: { read: true, insert: true, update: true, delete: true },
  invites: { read: true, insert: true, update: true, delete: true },
});
