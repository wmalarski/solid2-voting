import { Component, createEffect, createSignal, Show } from "solid-js";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, TaskInstance } from "~/integrations/jazz/schema";
import { useBoardContext } from "./contexts/board-context";
import { TaskActionMenu } from "./task-action-menu";

export const CurrentTaskColumn: Component = () => {
  const jazz = useJazzContext();
  const board = useBoardContext();

  const [activeTask, setActiveTask] = createSignal<TaskInstance>();

  createEffect(
    () => ({ board: board(), db: jazz.db }),
    ({ board, db }) => {
      if (!board.activeTaskId) {
        return;
      }

      return db.subscribeAll(app.tasks.where({ id: board.activeTaskId }), (delta) => {
        setActiveTask(delta.all.at(0) ?? undefined);
      });
    },
  );

  return (
    <div>
      <pre>{JSON.stringify(activeTask(), null, 2)}</pre>
      <Show when={activeTask()}>{(currentTask) => <TaskActionMenu task={currentTask()} />}</Show>
    </div>
  );
};
