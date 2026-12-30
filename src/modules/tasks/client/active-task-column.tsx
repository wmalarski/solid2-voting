import type { ComponentProps } from "@solidjs/web";
import { decode } from "decode-formdata";
import {
  type Component,
  createMemo,
  createProjection,
  createSignal,
  createUniqueId,
  For,
  Show,
} from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { DONE_TASK_STATUS, TODO_TASK_STATUS } from "~/modules/tasks/contract";
import { FIBONACCI_SEQUENCE } from "~/modules/votes/contract";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, type ParticipantInstance, type VoteInstance } from "~/integrations/jazz/app";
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
import { RotateCwIcon } from "~/ui/icons/rotate-cw-icon";
import { Input } from "~/ui/input/input";
import { ToggleButton, ToggleButtonGroup } from "~/ui/toggle-button/toggle-button";
import { type FormIssues, getInvalidProps, parseFormValidationError } from "~/ui/utils/forms";
import { ActiveTaskProvider, useActiveTaskContext } from "./contexts/active-task-context";
import { useBoardContext } from "~/modules/boards/client/contexts/board-context";
import {
  useCurrentParticipant,
  useParticipantsContext,
} from "~/modules/participants/client/contexts/participants-context";
import { TaskActionMenu } from "./task-action-menu";
import {
  VoteColumn,
  VoteList,
  VoteListRow,
  VoteParticipantColumn,
} from "~/modules/votes/client/vote-list-primitives";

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
        <For each={FIBONACCI_SEQUENCE}>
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
    <VoteList>
      <For each={participants}>
        {(participant) => <ParticipantsListItem votesMap={votesMap} participant={participant} />}
      </For>
    </VoteList>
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
    <VoteListRow>
      <VoteParticipantColumn participant={props.participant} />
      <VoteColumn task={activeTask()} vote={vote()} />
    </VoteListRow>
  );
};

const MoveToReadyDialog: Component = () => {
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
        {m.tasks_forms_move_to_ready()}
      </DialogTrigger>
      <AlertDialog
        description={m.common_confirm()}
        dialogId={dialogId}
        onSave={onSave}
        title={m.tasks_forms_move_to_ready()}
        submitColor="warning"
        submitLabel={m.common_save()}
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
  const jazz = useJazzContext();
  const activeTask = useActiveTaskContext();

  const onShowClick = () => {
    const resolvedActiveTask = activeTask();
    jazz().update(app.tasks, resolvedActiveTask.id, { status: DONE_TASK_STATUS });
  };

  return (
    <Button type="button" onClick={onShowClick}>
      {m.tasks_voting_show()}
    </Button>
  );
};

const ResetDialog: Component = () => {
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
        {m.tasks_forms_reset_votes()}
        <RotateCwIcon class="size-4" />
      </DialogTrigger>
      <AlertDialog
        description={m.common_confirm()}
        dialogId={dialogId}
        onSave={onSave}
        title={m.tasks_forms_reset_votes()}
        submitColor="warning"
        submitLabel={m.common_save()}
      />
    </>
  );
};

const MoveToFinishedDialog: Component = () => {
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
        {m.tasks_forms_move_to_done()}
        <ArrowRightIcon class="size-4" />
      </DialogTrigger>
      <Dialog id={dialogId}>
        <DialogBox>
          <DialogTitle>{m.tasks_forms_move_to_done()}</DialogTitle>
          <DialogDescription>{m.tasks_forms_move_to_done_description()}</DialogDescription>
          <form id={formId} onSubmit={onSubmit}>
            <Fieldset>
              <FormError message={issues()?.error} />
              <TaskEstimateInput issues={issues()} />
            </Fieldset>
          </form>
          <DialogActions>
            <DialogClose />
            <Button color="primary" form={formId} type="submit">
              {m.common_save()}
            </Button>
          </DialogActions>
        </DialogBox>
        <DialogBackdrop />
      </Dialog>
    </>
  );
};

const taskEstimateInputSchema = v.pipe(v.number(), v.picklist(FIBONACCI_SEQUENCE));

type TaskEstimateInputProps = {
  issues?: FormIssues;
  initialValue?: string;
};

const TaskEstimateInput: Component<TaskEstimateInputProps> = (props) => {
  return (
    <>
      <FieldsetLabel for="text">{m.tasks_fields_estimate()}</FieldsetLabel>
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
