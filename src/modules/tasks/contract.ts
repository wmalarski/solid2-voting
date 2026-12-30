import * as v from "valibot";
import { idSchema } from "../../integrations/validation";
import { fibonacciValueSchema } from "../votes/contract";

export const TODO_TASK_STATUS = "todo";
export const DONE_TASK_STATUS = "done";

export type TaskStatus = typeof TODO_TASK_STATUS | typeof DONE_TASK_STATUS;

export type Task = {
  id: string;
  text: string;
  estimate: number | null;
  status: TaskStatus;
  position: number;
  createdAt: number;
};

export const taskSchema = v.object({
  id: v.string(),
  text: v.string(),
  estimate: v.nullable(v.number()),
  status: v.picklist([TODO_TASK_STATUS, DONE_TASK_STATUS]),
  position: v.number(),
  createdAt: v.number(),
});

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
