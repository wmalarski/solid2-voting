import * as v from "valibot";
import { m } from "../../paraglide/messages.js";
import { idSchema, parseOrThrow } from "../../integrations/validation";
import {
  participantNameSchema,
  participantSchema,
  type Participant,
} from "../participants/contract";
import { taskSchema, taskTextSchema, taskTextsSchema, type Task } from "../tasks/contract";
import { fibonacciValueSchema, voteSchema, type Vote } from "../votes/contract";

export const BOARD_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Board = {
  id: string;
  title: string;
  ownerId: string;
  activeTaskId: string | null;
  version: number;
  createdAt: number;
};

export type BoardSummary = {
  id: string;
  title: string;
  ownerId: string;
  createdAt: number;
};

export type BoardSnapshot = {
  board: Board;
  tasks: Task[];
  participants: Participant[];
  votes: Vote[];
  version: number;
};

const boardSchema = v.object({
  id: v.string(),
  title: v.string(),
  ownerId: v.string(),
  activeTaskId: v.nullable(v.string()),
  version: v.number(),
  createdAt: v.number(),
});

export const boardSummarySchema = v.object({
  id: v.string(),
  title: v.string(),
  ownerId: v.string(),
  createdAt: v.number(),
});

export const boardSnapshotSchema = v.object({
  board: boardSchema,
  tasks: v.array(taskSchema),
  participants: v.array(participantSchema),
  votes: v.array(voteSchema),
  version: v.number(),
});

export function toBoardSummary(board: Board): BoardSummary {
  return {
    id: board.id,
    title: board.title,
    ownerId: board.ownerId,
    createdAt: board.createdAt,
  };
}

export function parseBoardId(value: string): string {
  return parseOrThrow(idSchema, value);
}

export const boardTitleSchema = v.pipe(
  v.string(() => m.validation_invalid()),
  v.trim(),
  v.minLength(1, () => m.validation_required()),
  v.maxLength(200, () => m.validation_max_length({ max: 200 })),
);

export const createBoardCommandSchema = v.object({
  title: boardTitleSchema,
  username: participantNameSchema,
  tasks: taskTextsSchema,
});
export type CreateBoardCommand = v.InferOutput<typeof createBoardCommandSchema>;

export const renameBoardCommandSchema = v.object({
  title: boardTitleSchema,
});
export type RenameBoardCommand = v.InferOutput<typeof renameBoardCommandSchema>;

export const boardActionSchema = v.variant("type", [
  v.object({
    type: v.literal("addTasks"),
    texts: taskTextsSchema,
  }),
  v.object({
    type: v.literal("updateTask"),
    taskId: idSchema,
    patch: v.object({ text: taskTextSchema }),
  }),
  v.object({
    type: v.literal("deleteTask"),
    taskId: idSchema,
  }),
  v.object({
    type: v.literal("setActiveTask"),
    taskId: idSchema,
  }),
  v.object({
    type: v.literal("retakeTask"),
    taskId: idSchema,
  }),
  v.object({
    type: v.literal("castVote"),
    taskId: idSchema,
    value: fibonacciValueSchema,
  }),
  v.object({
    type: v.literal("markTaskDone"),
    taskId: idSchema,
  }),
  v.object({
    type: v.literal("resetVotes"),
    taskId: idSchema,
  }),
  v.object({
    type: v.literal("moveTaskToReady"),
    taskId: idSchema,
  }),
  v.object({
    type: v.literal("finishTask"),
    taskId: idSchema,
    estimate: fibonacciValueSchema,
  }),
]);
export type BoardAction = v.InferOutput<typeof boardActionSchema>;
