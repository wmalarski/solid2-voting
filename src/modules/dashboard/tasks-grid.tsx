import { Component, createMemo, For } from "solid-js";
import { List, ListRow } from "~/ui/list/list";
import { TaskModel } from "./contexts/board-models";
import { useBoardStateContext } from "./contexts/board-state-context";

export const TasksGrid: Component = () => {
  return (
    <div class="grid grid-cols-3">
      <ReadyTasksColumn />
      <CurrentTaskColumn />
      <FinishedTasksColumn />
    </div>
  );
};

const ReadyTasksColumn: Component = () => {
  const boardStateContext = useBoardStateContext();

  return (
    <div>
      <pre>{JSON.stringify(boardStateContext.store.tasks, null, 2)}</pre>
      <List>
        <For each={boardStateContext.store.tasks.filter((task) => task.status === "todo")}>
          {(task) => <ReadTaskListItem task={task} />}
        </For>
      </List>
    </div>
  );
};

type ReadTaskListItemProps = {
  task: TaskModel;
};

const ReadTaskListItem: Component<ReadTaskListItemProps> = (props) => {
  return (
    <ListRow>
      <pre>{JSON.stringify(props.task, null, 2)}</pre>
    </ListRow>
  );
};

const CurrentTaskColumn: Component = () => {
  const boardStateContext = useBoardStateContext();

  const currentTask = createMemo(() => {
    const currentTaskId = boardStateContext.store.currentTaskId;
    return boardStateContext.store.tasks.find((task) => task.id === currentTaskId);
  });

  return (
    <div>
      <pre>{JSON.stringify(currentTask, null, 2)}</pre>
    </div>
  );
};

const FinishedTasksColumn: Component = () => {
  const boardStateContext = useBoardStateContext();

  return (
    <div>
      <List>
        <For each={boardStateContext.store.tasks.filter((task) => task.status === "done")}>
          {(task) => <FinishedTaskListItem task={task} />}
        </For>
      </List>
    </div>
  );
};

type FinishedTaskListItemProps = {
  task: TaskModel;
};

const FinishedTaskListItem: Component<FinishedTaskListItemProps> = (props) => {
  return (
    <ListRow>
      <pre>{JSON.stringify(props.task, null, 2)}</pre>
    </ListRow>
  );
};
