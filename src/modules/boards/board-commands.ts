import * as v from "valibot";
import { idSchema } from "../../integrations/validation";
import { participantNameSchema } from "../participants/participant";
import { taskTextSchema, taskTextsSchema } from "../tasks/task-commands";
import { fibonacciValueSchema } from "../votes/vote-commands";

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
