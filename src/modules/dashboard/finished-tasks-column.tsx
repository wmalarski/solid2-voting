import { Component, createStore, For, onCleanup, reconcile } from "solid-js";
import { useJazzContext } from "~/integrations/jazz/provider";
import { TaskInstance } from "~/integrations/jazz/schema";
import { List, ListRow } from "~/ui/list/list";
import { TaskActionMenu } from "./task-action-menu";

export const FinishedTasksColumn: Component = () => {
  const jazz = useJazzContext();

  const [tasks, setTasks] = createStore<TaskInstance[]>([]);

  onCleanup(
    jazz.db.subscribeAll(jazz.app.tasks.where({ status: "done" }), (delta) => {
      setTasks(reconcile(delta.all, "id"));
    }),
  );

  return (
    <div>
      <List>
        <For each={tasks}>{(task) => <FinishedTaskListItem task={task} />}</For>
      </List>
    </div>
  );
};

type FinishedTaskListItemProps = {
  task: TaskInstance;
};

const FinishedTaskListItem: Component<FinishedTaskListItemProps> = (props) => {
  return (
    <ListRow>
      <pre>{JSON.stringify(props.task, null, 2)}</pre>
      <TaskActionMenu task={props.task} />
    </ListRow>
  );
};
