import { Component, createEffect, createMemo, createStore, For, reconcile } from "solid-js";
import { useI18n } from "~/integrations/i18n";
import { DONE_TASK_STATUS } from "~/integrations/jazz/constants";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, TaskInstance } from "~/integrations/jazz/schema";
import { Button } from "~/ui/button/button";
import { ArrowLeftIcon } from "~/ui/icons/arrow-left-icon";
import { List, ListRow } from "~/ui/list/list";
import { useBoardContext } from "./contexts/board-context";
import { TaskActionMenu } from "./task-action-menu";

export const FinishedTasksColumn: Component = () => {
  const jazz = useJazzContext();
  const board = useBoardContext();

  const query = createMemo(() => {
    const resolvedBoard = board();
    const activeTaskId = resolvedBoard.activeTaskId;
    const idFilter = activeTaskId ? ({ id: { ne: activeTaskId } } as const) : {};
    return app.tasks.where({ status: DONE_TASK_STATUS, boardId: resolvedBoard.id, ...idFilter });
  });

  const [tasks, setTasks] = createStore<TaskInstance[]>(() => jazz().all(query()), []);

  createEffect(
    () => ({ db: jazz(), query: query() }),
    ({ query, db }) => db.subscribeAll(query, (delta) => setTasks(reconcile(delta.all, "id"))),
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
  const { t } = useI18n();

  const jazz = useJazzContext();
  const board = useBoardContext();

  const onRetakeClick = () => {
    jazz().update(app.boards, board().id, { activeTaskId: props.task.id });
  };

  return (
    <ListRow>
      <pre>{JSON.stringify(props.task, null, 2)}</pre>
      <Button onClick={onRetakeClick} disabled={Boolean(board().activeTaskId)} type="button">
        <ArrowLeftIcon class="size-4" />
        {t("tasks.voting.retake")}
      </Button>
      <TaskActionMenu task={props.task} />
    </ListRow>
  );
};
