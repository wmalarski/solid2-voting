import { Component, createEffect, createSignal, Show } from "solid-js";
import { useJazzContext } from "~/integrations/jazz/provider";
import { BoardInstance, TaskInstance } from "~/integrations/jazz/schema";
import { useBoardIdOrThrow } from "./contexts/board-id-context";
import { TaskActionMenu } from "./task-action-menu";

export const CurrentTaskColumn: Component = () => {
  const jazz = useJazzContext();

  const boardId = useBoardIdOrThrow();

  const [board, setBoard] = createSignal<BoardInstance>();

  createEffect(boardId, (boardId) => {
    return jazz.db.subscribeAll(jazz.app.boards.where({ id: boardId }), (delta) => {
      setBoard(delta.all.at(0) ?? undefined);
    });
  });

  const [activeTask, setActiveTask] = createSignal<TaskInstance>();

  createEffect(board, (board) => {
    if (!board || !board.activeTaskId) {
      return;
    }

    return jazz.db.subscribeAll(jazz.app.tasks.where({ id: board.activeTaskId }), (delta) => {
      setActiveTask(delta.all.at(0) ?? undefined);
    });
  });

  return (
    <div>
      <pre>{JSON.stringify(activeTask(), null, 2)}</pre>
      <Show when={activeTask()}>{(currentTask) => <TaskActionMenu task={currentTask()} />}</Show>
    </div>
  );
};
