import { Show, type Component } from "solid-js";

import { createJazzResourceSubscription } from "~/integrations/jazz/create-jazz-resource-subscription";
import { TaskListSchema } from "~/integrations/jazz/schema";
import { BoardsList } from "./boards-list";
import { BoardIdProvider, useBoardIdContext } from "./contexts/board-id-context";
import { BoardStateProvider, useBoardStateContext } from "./contexts/board-state-context";
import { CurrentTaskColumn } from "./current-task-column";
import { FinishedTasksColumn } from "./finished-tasks-column";
import { ReadyTasksColumn } from "./ready-tasks-column";

export const Dashboard: Component = () => {
  return (
    <BoardIdProvider>
      <Router />
    </BoardIdProvider>
  );
};

const Router: Component = () => {
  const [boardId] = useBoardIdContext();

  return (
    <Show when={boardId()} fallback={<BoardsList />}>
      <BoardStateProvider>
        <TasksGrid />
      </BoardStateProvider>
    </Show>
  );
};

const TasksGrid: Component = () => {
  const boardStateContext = useBoardStateContext();

  const tasks = createJazzResourceSubscription(() => ({
    id: boardStateContext.board().tasks.$jazz.id,
    schema: TaskListSchema,
    key: "TASK_GRID",
    // options: {},
  }));

  return (
    <div class="grid grid-cols-3">
      <ReadyTasksColumn />
      <CurrentTaskColumn />
      <FinishedTasksColumn />
    </div>
  );
};
