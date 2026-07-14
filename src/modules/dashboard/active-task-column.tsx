import { ComponentProps } from "@solidjs/web";
import { decode } from "decode-formdata";
import {
  Component,
  createMemo,
  createProjection,
  createSignal,
  createUniqueId,
  For,
  Show,
} from "solid-js";
import * as v from "valibot";
import { useI18n } from "~/integrations/i18n";
import { DONE_TASK_STATUS, TODO_TASK_STATUS } from "~/integrations/jazz/constants";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, ParticipantInstance, VoteInstance } from "~/integrations/jazz/schema";
import { AlertDialog } from "~/ui/alert-dialog/alert-dialog";
import { Button } from "~/ui/button/button";
import {
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "~/ui/dialog/dialog";
import { FieldError } from "~/ui/field-error/field-error";
import { Fieldset, FieldsetLabel } from "~/ui/fieldset/fieldset";
import { FormError } from "~/ui/form-error/form-error";
import { ArrowLeftIcon } from "~/ui/icons/arrow-left-icon";
import { ArrowRightIcon } from "~/ui/icons/arrow-right-icon";
import { CheckCircleIcon } from "~/ui/icons/check-circle-icon";
import { RotateCwIcon } from "~/ui/icons/rotate-cw-icon";
import { Input } from "~/ui/input/input";
import { List, ListColumn, ListRow } from "~/ui/list/list";
import { LoadingSpinner } from "~/ui/loading/loading";
import { ToggleButton, ToggleButtonGroup } from "~/ui/toggle-button/toggle-button";
import { FormIssues, getInvalidProps, parseFormValidationError } from "~/ui/utils/forms";
import { ActiveTaskProvider, useActiveTaskContext } from "./contexts/active-task-context";
import { useBoardContext } from "./contexts/board-context";
import { useCurrentParticipant, useParticipantsContext } from "./contexts/participants-context";
import { TaskActionMenu } from "./task-action-menu";

export const ActiveTaskColumn: Component = () => {
  const board = useBoardContext();

  return (
    <div class="flex flex-col gap-4">
      <Show when={board().activeTaskId}>
        <ActiveTaskProvider>
          <ActiveTaskTaskActionMenu />
          <VotingForm />
          <ParticipantsList />
          <div class="flex gap-2">
            <MoveToReadyDialog />
            <ShowOrResetButton />
            <MoveToFinishedDialog />
          </div>
        </ActiveTaskProvider>
      </Show>
    </div>
  );
};

const ActiveTaskTaskActionMenu: Component = () => {
  const activeTask = useActiveTaskContext();

  return <TaskActionMenu task={activeTask()} />;
};

const fibonacciSequence = [0, 1, 2, 3, 5, 8, 13, 20];

const VotingForm: Component = () => {
  const jazz = useJazzContext();
  const activeTask = useActiveTaskContext();
  const participant = useCurrentParticipant();

  const userVote = createMemo(() => {
    const votes = activeTask().votesViaTask;
    const participantId = participant().id;
    return votes.find((vote) => vote.participantId === participantId);
  });

  const onChange: ComponentProps<"form">["onChange"] = async (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const parsed = v.safeParse(
      v.object({ vote: v.number() }),
      decode(formData, { numbers: ["vote"] }),
    );

    if (!parsed.success) {
      return;
    }

    const db = jazz();
    const vote = userVote();

    if (vote) {
      db.update(app.votes, vote.id, { vote: parsed.output.vote });
      return;
    }

    const participantId = participant().id;
    const taskId = activeTask().id;
    db.insert(app.votes, { taskId, participantId, vote: parsed.output.vote });
  };

  return (
    <form onChange={onChange}>
      <ToggleButtonGroup>
        <For each={fibonacciSequence}>
          {(value) => (
            <ToggleButton
              checked={userVote()?.vote === value}
              value={value}
              name="vote"
              aria-label={String(value)}
            />
          )}
        </For>
      </ToggleButtonGroup>
    </form>
  );
};

const ParticipantsList: Component = () => {
  const participants = useParticipantsContext();
  const activeTask = useActiveTaskContext();

  const votesMap = createProjection<Record<string, VoteInstance>>((draft) => {
    activeTask().votesViaTask.forEach((vote) => {
      draft[vote.participantId] = vote;
    });
  }, {});

  return (
    <List>
      <For each={participants}>
        {(participant) => <ParticipantsListItem votesMap={votesMap} participant={participant} />}
      </For>
    </List>
  );
};

type ParticipantsListItemProps = {
  participant: ParticipantInstance;
  votesMap: Record<string, VoteInstance>;
};

const ParticipantsListItem: Component<ParticipantsListItemProps> = (props) => {
  const activeTask = useActiveTaskContext();

  const vote = createMemo<VoteInstance | undefined>(() => props.votesMap[props.participant.id]);

  return (
    <ListRow>
      <ListColumn grow class="font-semibold">
        {props.participant.name}
      </ListColumn>
      <Show
        when={vote()}
        fallback={
          <div>
            Not voted <LoadingSpinner />
          </div>
        }
      >
        {(vote) => (
          <Show
            when={activeTask().status === TODO_TASK_STATUS}
            fallback={<pre>{JSON.stringify(vote().vote)}</pre>}
          >
            <CheckCircleIcon />
          </Show>
        )}
      </Show>
    </ListRow>
  );
};

const MoveToReadyDialog: Component = () => {
  const { t } = useI18n();

  const jazz = useJazzContext();
  const activeTask = useActiveTaskContext();

  const dialogId = createUniqueId();

  const onSave = () => {
    const resolvedActiveTask = activeTask();

    const db = jazz();
    db.update(app.tasks, resolvedActiveTask.id, { status: TODO_TASK_STATUS });
    db.update(app.boards, resolvedActiveTask.boardId, { activeTaskId: null });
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

const ShowOrResetButton: Component = () => {
  const activeTask = useActiveTaskContext();

  return (
    <Show when={activeTask().status === DONE_TASK_STATUS} fallback={<ShowVotesButton />}>
      <ResetDialog />
    </Show>
  );
};

const ShowVotesButton: Component = () => {
  const { t } = useI18n();

  const jazz = useJazzContext();
  const activeTask = useActiveTaskContext();

  const onShowClick = () => {
    const resolvedActiveTask = activeTask();
    jazz().update(app.tasks, resolvedActiveTask.id, { status: DONE_TASK_STATUS });
  };

  return (
    <Button type="button" onClick={onShowClick}>
      {t("tasks.voting.show")}
    </Button>
  );
};

const ResetDialog: Component = () => {
  const { t } = useI18n();

  const jazz = useJazzContext();
  const activeTask = useActiveTaskContext();

  const dialogId = createUniqueId();

  const onSave = () => {
    const resolvedActiveTask = activeTask();
    const activeTaskId = resolvedActiveTask.id;
    const voteIds = resolvedActiveTask.votesViaTask.map((vote) => vote.id);

    const db = jazz();
    voteIds.forEach((voteId) => db.delete(app.votes, voteId));
    db.update(app.tasks, activeTaskId, { estimate: null, status: TODO_TASK_STATUS });
  };

  return (
    <>
      <DialogTrigger
        disabled={activeTask().status !== DONE_TASK_STATUS}
        color="warning"
        for={dialogId}
      >
        {t("tasks.forms.resetVotes")}
        <RotateCwIcon class="size-4" />
      </DialogTrigger>
      <AlertDialog
        description={t("common.confirm")}
        dialogId={dialogId}
        onSave={onSave}
        title={t("tasks.forms.resetVotes")}
        submitColor="warning"
        submitLabel={t("common.save")}
      />
    </>
  );
};

const MoveToFinishedDialog: Component = () => {
  const { t } = useI18n();

  const jazz = useJazzContext();
  const board = useBoardContext();
  const activeTask = useActiveTaskContext();

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit: ComponentProps<"form">["onSubmit"] = async (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const parsed = v.safeParse(
      v.object({ estimate: taskEstimateInputSchema }),
      decode(formData, { numbers: ["estimate"] }),
    );

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    const boardId = board().id;
    const resolvedActiveTask = activeTask();
    const activeTaskId = resolvedActiveTask.id;

    const db = jazz();

    db.update(app.boards, boardId, { activeTaskId: null });
    db.update(app.tasks, activeTaskId, parsed.output);
  };

  return (
    <>
      <DialogTrigger
        disabled={activeTask().status !== DONE_TASK_STATUS}
        color="primary"
        for={dialogId}
      >
        {t("tasks.forms.moveToDone")}
        <ArrowRightIcon class="size-4" />
      </DialogTrigger>
      <Dialog id={dialogId}>
        <DialogBox>
          <DialogTitle>{t("tasks.forms.moveToDone")}</DialogTitle>
          <DialogDescription>{t("tasks.forms.moveToDoneDescription")}</DialogDescription>
          <form id={formId} onSubmit={onSubmit}>
            <Fieldset>
              <FormError message={issues()?.error} />
              <TaskEstimateInput issues={issues()} />
            </Fieldset>
          </form>
          <DialogActions>
            <DialogClose />
            <Button color="primary" form={formId} type="submit">
              {t("common.save")}
            </Button>
          </DialogActions>
        </DialogBox>
        <DialogBackdrop />
      </Dialog>
    </>
  );
};

const taskEstimateInputSchema = v.pipe(v.number(), v.picklist(fibonacciSequence));

type TaskEstimateInputProps = {
  issues?: FormIssues;
  initialValue?: string;
};

const TaskEstimateInput: Component<TaskEstimateInputProps> = (props) => {
  const { t } = useI18n();

  return (
    <>
      <FieldsetLabel for="text">{t("tasks.fields.estimate")}</FieldsetLabel>
      <Input
        id="estimate"
        name="estimate"
        required
        width="full"
        type="number"
        min={0}
        value={props.initialValue}
        {...getInvalidProps("estimate", props.issues)}
      />
      <FieldError id="estimate-error" message={props.issues?.errors?.estimate} />
    </>
  );
};
