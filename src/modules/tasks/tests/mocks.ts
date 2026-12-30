import { TODO_TASK_STATUS, type Task } from "../contract";

export const TASK_ID = "44444444-4444-4444-8444-444444444444";

export function taskMock(overrides: Partial<Task> = {}): Task {
  return {
    id: TASK_ID,
    text: "Task",
    estimate: null,
    status: TODO_TASK_STATUS,
    position: 0,
    createdAt: 1,
    ...overrides,
  };
}
