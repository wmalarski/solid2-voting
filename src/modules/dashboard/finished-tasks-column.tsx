import { Component, createEffect, createStore, For, reconcile } from "solid-js";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, TaskInstance } from "~/integrations/jazz/schema";
import { List, ListRow } from "~/ui/list/list";
import { useBoardContext } from "./contexts/board-context";
import { TaskActionMenu } from "./task-action-menu";

export const FinishedTasksColumn: Component = () => {
  const jazz = useJazzContext();
  const board = useBoardContext();

  const [tasks, setTasks] = createStore<TaskInstance[]>([]);

  createEffect(
    () => ({ db: jazz.db, activeTaskId: board().activeTaskId }),
    ({ activeTaskId, db }) => {
      const idFilter = activeTaskId ? ({ id: { ne: activeTaskId } } as const) : {};
      return db.subscribeAll(app.tasks.where({ status: "done", ...idFilter }), (delta) => {
        setTasks((current) => {
          reconcile(delta.all, "id")(current);
        });
      });
    },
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
