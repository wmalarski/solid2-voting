import { Component, createMemo, Show } from "solid-js";
import { useBoardStateContext } from "./contexts/board-state-context";
import { TaskActionMenu } from "./task-action-menu";

export const CurrentTaskColumn: Component = () => {
  const boardStateContext = useBoardStateContext();

  const currentTask = createMemo(() => {
    const currentTaskId = boardStateContext.store.currentTaskId;
    return boardStateContext.store.tasks.find((task) => task.id === currentTaskId);
  });

  return (
    <div>
      <pre>{JSON.stringify(currentTask, null, 2)}</pre>
      <Show when={currentTask()}>{(currentTask) => <TaskActionMenu task={currentTask()} />}</Show>
    </div>
  );
};
