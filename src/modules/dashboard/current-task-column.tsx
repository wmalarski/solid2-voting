import { ComponentProps } from "@solidjs/web";
import { decode } from "decode-formdata";
import {
  Component,
  createEffect,
  createSignal,
  createStore,
  createUniqueId,
  For,
  reconcile,
  Show,
} from "solid-js";
import * as v from "valibot";
import { useI18n } from "~/integrations/i18n";
import { useSessionOrThrow } from "~/integrations/jazz/auth-provider";
import { DONE_TASK_STATUS, TODO_TASK_STATUS } from "~/integrations/jazz/constants";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, TaskInstance, VoteInstance } from "~/integrations/jazz/schema";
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
            <VotingForm activeTask={activeTask()} />
            <VotesList activeTask={activeTask()} />
            <MoveToReadyDialog activeTask={activeTask()} />
            <ShowVotesButton activeTask={activeTask()} />
          </>
        )}
      </Show>
    </div>
  );
};

const fibonacciSequence = [0, 1, 2, 3, 5, 8, 13, 20];

type VotingFormProps = {
  activeTask: TaskInstance;
};

const VotingForm: Component<VotingFormProps> = (props) => {
  const jazz = useJazzContext();
  const session = useSessionOrThrow();

  const onChange: ComponentProps<"form">["onChange"] = async (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const parsed = v.safeParse(
      v.object({
        vote: v.number(),
      }),
      decode(formData, { numbers: ["vote"] }),
    );

    if (!parsed.success) {
      return;
    }

    const userId = session().user_id;
    const taskId = props.activeTask.id;
    const db = jazz();

    const vote = await db.one(app.votes.where({ userId, taskId }));

    if (vote) {
      db.update(app.votes, vote.id, { vote: parsed.output.vote });
      return;
    }

    db.insert(app.votes, { taskId, userId, vote: parsed.output.vote });
  };

  return (
    <form onChange={onChange}>
      <ToggleButtonGroup>
        <For each={fibonacciSequence}>
          {(value) => <ToggleButton value={value} name="vote" aria-label={String(value)} />}
        </For>
      </ToggleButtonGroup>
    </form>
  );
};

type VotesListProps = {
  activeTask: TaskInstance;
};

const VotesList: Component<VotesListProps> = (props) => {
  const jazz = useJazzContext();

  const [votes, setVotes] = createStore<VoteInstance[]>([]);

  createEffect(
    () => ({ db: jazz(), activeTaskId: props.activeTask.id }),
    ({ activeTaskId, db }) => {
      return db.subscribeAll(app.votes.where({ taskId: activeTaskId }), (delta) => {
        setVotes(reconcile(delta.all, "id"));
      });
    },
  );

  return (
    <>
      <For each={votes}>{(vote) => <pre>{JSON.stringify(vote, null, 2)}</pre>}</For>
    </>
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
