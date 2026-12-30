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
