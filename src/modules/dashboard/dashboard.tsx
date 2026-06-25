import { Show, type Component } from "solid-js";

import { BoardsList } from "./boards-list";
import { BoardIdProvider, useBoardIdContext } from "./contexts/board-id-context";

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
    <Show
      when={boardId()}
      fallback={
        <div>
          <BoardsList />
        </div>
      }
    >
      <div>
        <BoardsList />
      </div>
    </Show>
  );
};
