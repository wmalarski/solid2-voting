import { createEffect, Show, type Component } from "solid-js";

import { BoardsList } from "./boards-list";
import { BoardIdProvider, useBoardIdContext } from "./contexts/board-id-context";
import { BoardStateProvider } from "./contexts/board-state-context";
import { TasksGrid } from "./tasks-grid";

export const Dashboard: Component = () => {
  return (
    <BoardIdProvider>
      <Router />
    </BoardIdProvider>
  );
};

const Router: Component = () => {
  const [boardId] = useBoardIdContext();

  createEffect(boardId, console.log);

  return (
    <Show when={boardId()} fallback={<BoardsList />}>
      <BoardStateProvider>
        <TasksGrid />
      </BoardStateProvider>
    </Show>
  );
};
