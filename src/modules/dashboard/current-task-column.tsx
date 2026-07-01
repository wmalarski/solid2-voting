import { Component, createEffect, createSignal, createUniqueId, For, Show } from "solid-js";
import { useI18n } from "~/integrations/i18n";
import { useAuthContext } from "~/integrations/jazz/auth-provider";
import { DONE_TASK_STATUS, TODO_TASK_STATUS } from "~/integrations/jazz/constants";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, TaskInstance } from "~/integrations/jazz/schema";
import { AlertDialog } from "~/ui/alert-dialog/alert-dialog";
import { Button } from "~/ui/button/button";
import { DialogTrigger } from "~/ui/dialog/dialog";
import { ArrowLeftIcon } from "~/ui/icons/arrow-left-icon";
import { ToggleButton, ToggleButtonGroup } from "~/ui/toggle-button/toggle-button";
import { useBoardContext } from "./contexts/board-context";
import { TaskActionMenu } from "./task-action-menu";

export const CurrentTaskColumn: Component = () => {
  const jazz = useJazzContext();
  const board = useBoardContext();

  const [activeTask, setActiveTask] = createSignal<TaskInstance>();

  createEffect(
    () => ({ board: board(), db: jazz() }),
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
      <Show when={activeTask()}>
        {(activeTask) => (
          <>
            <TaskActionMenu task={activeTask()} />
            <VotingForm />
            <MoveToReadyDialog activeTask={activeTask()} />
            <ShowVotesButton activeTask={activeTask()} />
          </>
        )}
      </Show>
    </div>
  );
};

const fibonacciSequence = [1, 2, 3, 5, 8, 13, 20];

const VotingForm: Component = () => {
  const authContext = useAuthContext();

  return (
    <form>
      <pre>{JSON.stringify(authContext(), null, 2)}</pre>
      <ToggleButtonGroup>
        <For each={fibonacciSequence}>
          {(value) => <ToggleButton name="vote" aria-label={String(value)} />}
        </For>
      </ToggleButtonGroup>
    </form>
  );
};

type MoveToReadyDialogProps = {
  activeTask: TaskInstance;
};

const MoveToReadyDialog: Component<MoveToReadyDialogProps> = (props) => {
  const { t } = useI18n();

  const jazz = useJazzContext();

  const dialogId = createUniqueId();

  const onSave = () => {
    jazz().transaction((tx) => {
      tx.update(app.boards, props.activeTask.boardId, { activeTaskId: null });
      tx.update(app.tasks, props.activeTask.id, { status: TODO_TASK_STATUS });
    });
  };

  return (
    <>
      <DialogTrigger color="primary" for={dialogId}>
        <ArrowLeftIcon class="size-4" />
        {t("tasks.forms.moveToReady")}
      </DialogTrigger>
      <AlertDialog
        description={t("common.confirm")}
        dialogId={dialogId}
        onSave={onSave}
        title={t("tasks.forms.moveToReady")}
        submitColor="warning"
        submitLabel={t("common.save")}
      />
    </>
  );
};

type ShowVotesButtonProps = {
  activeTask: TaskInstance;
};

const ShowVotesButton: Component<ShowVotesButtonProps> = (props) => {
  const { t } = useI18n();

  const jazz = useJazzContext();

  const onShowClick = () => {
    jazz().update(app.tasks, props.activeTask.id, { status: DONE_TASK_STATUS });
  };

  return (
    <Button type="button" onClick={onShowClick}>
      {t("tasks.voting.show")}
    </Button>
  );
};
