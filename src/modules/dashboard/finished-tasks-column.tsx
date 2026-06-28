import { Component, For } from "solid-js";
import { List, ListRow } from "~/ui/list/list";
import { TaskModel } from "./contexts/board-models";
import { useBoardStateContext } from "./contexts/board-state-context";
import { TaskActionMenu } from "./task-action-menu";

export const FinishedTasksColumn: Component = () => {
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
      <TaskActionMenu task={props.task} />
    </ListRow>
  );
};
