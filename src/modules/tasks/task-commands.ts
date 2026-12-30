import * as v from "valibot";
import { idSchema } from "../../integrations/validation";
import { fibonacciValueSchema } from "../votes/vote-commands";

export const taskTextSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(1000));

export const taskTextsSchema = v.pipe(v.array(taskTextSchema), v.minLength(1), v.maxLength(200));

export const addTasksCommandSchema = v.object({
  texts: taskTextsSchema,
});
export type AddTasksCommand = v.InferOutput<typeof addTasksCommandSchema>;

export const updateTaskCommandSchema = v.object({
  taskId: idSchema,
  patch: v.object({
    text: taskTextSchema,
  }),
});
export type UpdateTaskCommand = v.InferOutput<typeof updateTaskCommandSchema>;

export const taskIdCommandSchema = v.object({
  taskId: idSchema,
});
export type TaskIdCommand = v.InferOutput<typeof taskIdCommandSchema>;

export const finishTaskCommandSchema = v.object({
  taskId: idSchema,
  estimate: fibonacciValueSchema,
});
export type FinishTaskCommand = v.InferOutput<typeof finishTaskCommandSchema>;
