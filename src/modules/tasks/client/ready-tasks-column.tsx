import type { ComponentProps } from "@solidjs/web";
import { decode } from "decode-formdata";
import { type Component, createSignal, createUniqueId, For, useContext } from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { BoardContext, BoardStoreContext } from "~/modules/boards/client/contexts/board-context";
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
import { Fieldset } from "~/ui/fieldset/fieldset";
import { FormError } from "~/ui/form-error/form-error";
import { ArrowRightIcon } from "~/ui/icons/arrow-right-icon";
import { PlusIcon } from "~/ui/icons/plus-icon";
import { type FormIssues, parseFormValidationError } from "~/ui/utils/forms";
import { BoardTasksTextarea, boardTasksTextareaSchema } from "~/modules/boards/client/board-fields";
import type { Task } from "../contract";
import { TaskActionMenu } from "./task-action-menu";
import {
  TaskList,
  TaskListRow,
  TaskRowFooter,
  TaskRowHeader,
  TaskRowInformations,
  TaskRowTitle,
} from "./task-list-primitives";

export const ReadyTasksColumn: Component = () => {
  const store = useContext(BoardStoreContext);

  return (
    <div>
      <InsertTasksDialog />
      <TaskList>
        <For each={store.readyTasks}>{(task) => <ReadyTaskListItem task={task} />}</For>
      </TaskList>
    </div>
  );
};

type ReadyTaskListItemProps = {
  task: Task;
};

const ReadyTaskListItem: Component<ReadyTaskListItemProps> = (props) => {
  const store = useContext(BoardStoreContext);
  const board = useContext(BoardContext);

  const onVoteClick = () => {
    void store.setActiveTask(props.task.id);
  };

  return (
    <TaskListRow>
      <TaskRowHeader>
        <TaskRowTitle />
        <TaskActionMenu task={props.task} />
      </TaskRowHeader>
      <TaskRowInformations task={props.task} />
      <TaskRowFooter>
        <Button
          onClick={onVoteClick}
          disabled={Boolean(board()?.activeTaskId) || !store.canMutate()}
          type="button"
        >
          {m.tasks_voting_vote()}
          <ArrowRightIcon class="size-4" />
        </Button>
      </TaskRowFooter>
    </TaskListRow>
  );
};

const InsertTasksDialog: Component = () => {
  const store = useContext(BoardStoreContext);

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();
  const [apiError, setApiError] = createSignal<string | null>(null);
  const [submitting, setSubmitting] = createSignal(false);

  let formElement: HTMLFormElement | undefined;
  let requestId = 0;

  const resetDialog = () => {
    requestId += 1;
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
      v.object({ tasks: boardTasksTextareaSchema }),
      decode(new FormData(form)),
    );

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    const currentRequestId = ++requestId;
    setIssues(undefined);
    setApiError(null);
    setSubmitting(true);
    try {
      const result = await store.addTasks(parsed.output.tasks);
      if (currentRequestId !== requestId) {
        return;
      }
      if (result.ok) {
        form.reset();
        closeDialog(dialogId);
      } else {
        setApiError(result.error);
      }
    } finally {
      if (currentRequestId === requestId) {
        setSubmitting(false);
      }
    }
  };

  return (
    <>
      <DialogTrigger color="primary" for={dialogId} disabled={!store.canMutate()}>
        <PlusIcon class="size-4" />
        {m.tasks_forms_add()}
      </DialogTrigger>
      <Dialog id={dialogId} onClose={resetDialog}>
        <DialogBox>
          <DialogTitle>{m.tasks_forms_add()}</DialogTitle>
          <DialogDescription>{m.tasks_forms_add_description()}</DialogDescription>
          <form
            id={formId}
            ref={(element) => {
              formElement = element;
            }}
            onSubmit={onSubmit}
          >
            <Fieldset>
              <FormError message={issues()?.error ?? apiError() ?? undefined} />
              <BoardTasksTextarea issues={issues()} />
            </Fieldset>
          </form>
          <DialogActions>
            <DialogClose />
            <Button
              color="primary"
              form={formId}
              type="submit"
              isLoading={submitting()}
              disabled={submitting() || !store.canMutate()}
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
