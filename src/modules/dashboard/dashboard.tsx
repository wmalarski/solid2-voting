import { Show, type Component } from "solid-js";
import { BoardsList } from "./boards-list";
import { BoardIdProvider, useBoardIdContext } from "./contexts/board-id-context";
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
      <TasksGrid />
    </Show>
  );
};

const TasksGrid: Component = () => {
  return (
    <div class="grid grid-cols-3">
      <ReadyTasksColumn />
      <CurrentTaskColumn />
      <FinishedTasksColumn />
    </div>
  );
};
