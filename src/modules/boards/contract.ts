import * as v from "valibot";
import { idSchema, parseOrThrow } from "../../integrations/validation";
import type { Participant } from "../participants/contract";
import { participantNameSchema } from "../participants/contract";
import { taskTextSchema, taskTextsSchema, type Task } from "../tasks/contract";
import { fibonacciValueSchema, type Vote } from "../votes/contract";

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

const titleSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(200));

export const createBoardCommandSchema = v.object({
  title: titleSchema,
  username: participantNameSchema,
  tasks: taskTextsSchema,
});
export type CreateBoardCommand = v.InferOutput<typeof createBoardCommandSchema>;

export const renameBoardCommandSchema = v.object({
  title: titleSchema,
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
