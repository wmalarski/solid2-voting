import type { ComponentProps } from "@solidjs/web";
import { decode } from "decode-formdata";
import {
  type Component,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Show,
  useContext,
} from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { BoardContext, BoardStoreContext } from "~/modules/boards/client/contexts/board-context";
import type { Participant } from "~/modules/participants/contract";
import {
  ParticipantsContext,
  useCurrentParticipant,
} from "~/modules/participants/client/contexts/participants-context";
import { DONE_TASK_STATUS, type Task } from "~/modules/tasks/contract";
import {
  FIBONACCI_SEQUENCE,
  fibonacciValueSchema,
  type FibonacciValue,
  type Vote,
} from "~/modules/votes/contract";
import { AlertDialog } from "~/ui/alert-dialog/alert-dialog";
import { Button } from "~/ui/button/button";
import {
  closeDialog,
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
import { ActiveTaskContext, ActiveTaskProvider } from "./contexts/active-task-context";
import { TaskActionMenu } from "./task-action-menu";
import {
  VoteColumn,
  VoteList,
  VoteListRow,
  VoteParticipantColumn,
} from "~/modules/votes/client/vote-list-primitives";

export const ActiveTaskColumn: Component = () => {
  const board = useContext(BoardContext);

  return (
    <div class="flex flex-col gap-4">
      <Show when={board()?.activeTaskId} keyed>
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
  const activeTask = useContext(ActiveTaskContext);

  return <TaskActionMenu task={activeTask()} />;
};

const VotingForm: Component = () => {
  const store = useContext(BoardStoreContext);
  const activeTask = useContext(ActiveTaskContext);
  const participant = useCurrentParticipant();

  const [pendingVote, setPendingVote] = createSignal<FibonacciValue | null>(null);
  let latestRequest = 0;

  const userVote = createMemo<Vote | undefined>(
    () => {
      const currentParticipant = participant();
      if (!currentParticipant) {
        return undefined;
      }
      const taskId = activeTask().id;
      return store.state.votes.find(
        (vote) => vote.taskId === taskId && vote.participantId === currentParticipant.id,
      );
    },
    { name: "userVote" },
  );

  const selectedVote = () => pendingVote() ?? userVote()?.vote ?? null;

  const onChange: ComponentProps<"form">["onChange"] = (event) => {
    const formData = new FormData(event.currentTarget);
    const parsed = v.safeParse(
      v.object({ vote: fibonacciValueSchema }),
      decode(formData, { numbers: ["vote"] }),
    );

    if (!parsed.success) {
      return;
    }

    const nextVote = parsed.output.vote;
    const requestId = ++latestRequest;
    setPendingVote(nextVote);
    void store.castVote(activeTask().id, nextVote).finally(() => {
      if (latestRequest === requestId) {
        setPendingVote(null);
      }
    });
  };

  return (
    <Show when={participant()} fallback={<p>{m.participants_current_missing()}</p>}>
      <form onChange={onChange}>
        <ToggleButtonGroup>
          <For each={FIBONACCI_SEQUENCE}>
            {(value) => (
              <ToggleButton
                checked={selectedVote() === value}
                disabled={!store.canMutate()}
                value={value}
                name="vote"
                aria-label={String(value)}
              />
            )}
          </For>
        </ToggleButtonGroup>
      </form>
    </Show>
  );
};

const ParticipantsList: Component = () => {
  const store = useContext(BoardStoreContext);
  const participants = useContext(ParticipantsContext);
  const activeTask = useContext(ActiveTaskContext);

  const votesByParticipant = createMemo(
    () => {
      const taskId = activeTask().id;
      const map = new Map<string, Vote>();
      for (const vote of store.state.votes) {
        if (vote.taskId === taskId) {
          map.set(vote.participantId, vote);
        }
      }
      return map;
    },
    { name: "votesByParticipant" },
  );

  return (
    <VoteList>
      <For each={participants()}>
        {(participant) => (
          <ParticipantsListItem
            participant={participant}
            votes={votesByParticipant()}
            task={activeTask()}
          />
        )}
      </For>
    </VoteList>
  );
};

type ParticipantsListItemProps = {
  participant: Participant;
  votes: Map<string, Vote>;
  task: Task;
};

const ParticipantsListItem: Component<ParticipantsListItemProps> = (props) => {
  const vote = createMemo(() => props.votes.get(props.participant.id), {
    name: "participantVote",
  });

  return (
    <VoteListRow>
      <VoteParticipantColumn participant={props.participant} />
      <VoteColumn task={props.task} vote={vote()} />
    </VoteListRow>
  );
};

function createRequestGuard() {
  let generation = 0;
  return {
    start: () => ++generation,
    reset: () => {
      generation += 1;
    },
    isCurrent: (requestId: number) => requestId === generation,
  };
}

function createAsyncDialogState() {
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const requestGuard = createRequestGuard();
  const reset = () => {
    requestGuard.reset();
    setLoading(false);
    setError(null);
  };
  return { error, loading, requestGuard, reset, setError, setLoading };
}

const MoveToReadyDialog: Component = () => {
  const store = useContext(BoardStoreContext);
  const activeTask = useContext(ActiveTaskContext);
  const dialogId = createUniqueId();

  const {
    loading: saving,
    setLoading: setSaving,
    error,
    setError,
    requestGuard,
    reset: resetDialog,
  } = createAsyncDialogState();

  const onSave = async () => {
    if (saving()) {
      return;
    }
    const requestId = requestGuard.start();
    setSaving(true);
    setError(null);
    try {
      const result = await store.moveTaskToReady(activeTask().id);
      if (!requestGuard.isCurrent(requestId)) {
        return;
      }
      if (result.ok) {
        closeDialog(dialogId);
      } else {
        setError(result.error);
      }
    } finally {
      if (requestGuard.isCurrent(requestId)) {
        setSaving(false);
      }
    }
  };

  return (
    <>
      <DialogTrigger color="primary" for={dialogId} disabled={!store.canMutate()}>
        <ArrowLeftIcon class="size-4" />
        {m.tasks_forms_move_to_ready()}
      </DialogTrigger>
      <AlertDialog
        description={m.common_confirm()}
        dialogId={dialogId}
        error={error() ?? undefined}
        isLoading={saving()}
        onClose={resetDialog}
        onSave={() => void onSave()}
        title={m.tasks_forms_move_to_ready()}
        submitColor="warning"
        submitLabel={m.common_save()}
      />
    </>
  );
};

const ShowOrResetButton: Component = () => {
  const activeTask = useContext(ActiveTaskContext);

  return (
    <Show when={activeTask().status === DONE_TASK_STATUS} fallback={<ShowVotesButton />}>
      <ResetDialog />
    </Show>
  );
};

const ShowVotesButton: Component = () => {
  const store = useContext(BoardStoreContext);
  const activeTask = useContext(ActiveTaskContext);

  const onShowClick = () => {
    void store.markTaskDone(activeTask().id);
  };

  return (
    <Button type="button" onClick={onShowClick} disabled={!store.canMutate()}>
      {m.tasks_voting_show()}
    </Button>
  );
};

const ResetDialog: Component = () => {
  const store = useContext(BoardStoreContext);
  const activeTask = useContext(ActiveTaskContext);
  const dialogId = createUniqueId();

  const {
    loading: saving,
    setLoading: setSaving,
    error,
    setError,
    requestGuard,
    reset: resetDialog,
  } = createAsyncDialogState();

  const onSave = async () => {
    if (saving()) {
      return;
    }
    const requestId = requestGuard.start();
    setSaving(true);
    setError(null);
    try {
      const result = await store.resetVotes(activeTask().id);
      if (!requestGuard.isCurrent(requestId)) {
        return;
      }
      if (result.ok) {
        closeDialog(dialogId);
      } else {
        setError(result.error);
      }
    } finally {
      if (requestGuard.isCurrent(requestId)) {
        setSaving(false);
      }
    }
  };

  return (
    <>
      <DialogTrigger
        disabled={activeTask().status !== DONE_TASK_STATUS || !store.canMutate()}
        color="warning"
        for={dialogId}
      >
        {m.tasks_forms_reset_votes()}
        <RotateCwIcon class="size-4" />
      </DialogTrigger>
      <AlertDialog
        description={m.common_confirm()}
        dialogId={dialogId}
        error={error() ?? undefined}
        isLoading={saving()}
        onClose={resetDialog}
        onSave={() => void onSave()}
        title={m.tasks_forms_reset_votes()}
        submitColor="warning"
        submitLabel={m.common_save()}
      />
    </>
  );
};

const MoveToFinishedDialog: Component = () => {
  const store = useContext(BoardStoreContext);
  const activeTask = useContext(ActiveTaskContext);

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();
  const [apiError, setApiError] = createSignal<string | null>(null);
  const [submitting, setSubmitting] = createSignal(false);

  let formElement: HTMLFormElement | undefined;
  const requestGuard = createRequestGuard();

  const resetDialog = () => {
    requestGuard.reset();
    setIssues(undefined);
    setApiError(null);
    setSubmitting(false);
    formElement?.reset();
  };

  const onSubmit: ComponentProps<"form">["onSubmit"] = async (event) => {
    event.preventDefault();
    if (submitting()) {
      return;
    }
    const form = event.currentTarget;

    const parsed = v.safeParse(
      v.object({ estimate: fibonacciValueSchema }),
      decode(new FormData(form), { numbers: ["estimate"] }),
    );

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    const requestId = requestGuard.start();
    setIssues(undefined);
    setApiError(null);
    setSubmitting(true);
    try {
      const result = await store.finishTask(activeTask().id, parsed.output.estimate);
      if (!requestGuard.isCurrent(requestId)) {
        return;
      }
      if (result.ok) {
        form.reset();
        closeDialog(dialogId);
      } else {
        setApiError(result.error);
      }
    } finally {
      if (requestGuard.isCurrent(requestId)) {
        setSubmitting(false);
      }
    }
  };

  return (
    <>
      <DialogTrigger
        disabled={activeTask().status !== DONE_TASK_STATUS || !store.canMutate()}
        color="primary"
        for={dialogId}
      >
        {m.tasks_forms_move_to_done()}
        <ArrowRightIcon class="size-4" />
      </DialogTrigger>
      <Dialog id={dialogId} onClose={resetDialog}>
        <DialogBox>
          <DialogTitle>{m.tasks_forms_move_to_done()}</DialogTitle>
          <DialogDescription>{m.tasks_forms_move_to_done_description()}</DialogDescription>
          <form
            id={formId}
            ref={(element) => {
              formElement = element;
            }}
            onSubmit={onSubmit}
          >
            <Fieldset>
              <FormError message={issues()?.error ?? apiError() ?? undefined} />
              <TaskEstimateInput issues={issues()} />
            </Fieldset>
          </form>
          <DialogActions>
            <DialogClose />
            <Button
              color="primary"
              form={formId}
              type="submit"
              isLoading={submitting()}
              disabled={submitting()}
            >
              {m.common_save()}
            </Button>
          </DialogActions>
        </DialogBox>
        <DialogBackdrop />
      </Dialog>
    </>
  );
};

type TaskEstimateInputProps = {
  issues?: FormIssues;
  initialValue?: string;
};

const TaskEstimateInput: Component<TaskEstimateInputProps> = (props) => {
  const fieldId = createUniqueId();
  const errorId = `${fieldId}-error`;

  return (
    <>
      <FieldsetLabel for={fieldId}>{m.tasks_fields_estimate()}</FieldsetLabel>
      <Input
        id={fieldId}
        name="estimate"
        required
        width="full"
        type="number"
        min={0}
        defaultValue={props.initialValue}
        {...getInvalidProps("estimate", props.issues, errorId)}
      />
      <FieldError id={errorId} message={props.issues?.errors?.estimate} />
    </>
  );
};
