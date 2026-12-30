import type { ComponentProps } from "@solidjs/web";
import { type Component, createSignal, createUniqueId, useContext } from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { BoardStoreContext } from "~/modules/boards/client/contexts/board-context";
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
  openDialog,
} from "~/ui/dialog/dialog";
import { DropdownMenu, DropdownTrigger } from "~/ui/dropdown/dropdown";
import { FieldError } from "~/ui/field-error/field-error";
import { Fieldset, FieldsetLabel } from "~/ui/fieldset/fieldset";
import { FormError } from "~/ui/form-error/form-error";
import { EllipsisIcon } from "~/ui/icons/ellipsis-icon";
import { Input } from "~/ui/input/input";
import { MenuItem } from "~/ui/menu/menu";
import {
  type FormIssues,
  getInvalidProps,
  parseFormValidationError,
  transformFormData,
} from "~/ui/utils/forms";
import { type Task, taskTextSchema } from "../contract";

type TaskActionMenuProps = {
  task: Task;
};

export const TaskActionMenu: Component<TaskActionMenuProps> = (props) => {
  const anchorName = createUniqueId();
  const popoverTarget = createUniqueId();

  const deleteDialogId = createUniqueId();
  const updateDialogId = createUniqueId();

  let menuElement: HTMLUListElement | undefined;

  const onMenuClickFactory = (dialogId: string) => () => {
    if (menuElement?.matches(":popover-open")) {
      menuElement.hidePopover();
    }
    openDialog(dialogId);
  };

  return (
    <>
      <DropdownTrigger
        variant="ghost"
        anchorName={anchorName}
        popovertarget={popoverTarget}
        aria-label={m.common_open()}
        shape="circle"
      >
        <EllipsisIcon />
      </DropdownTrigger>
      <DropdownMenu
        ref={(element) => {
          menuElement = element;
        }}
        anchorName={anchorName}
        id={popoverTarget}
      >
        <MenuItem onClick={onMenuClickFactory(updateDialogId)}>
          <span>{m.common_update()}</span>
        </MenuItem>
        <MenuItem onClick={onMenuClickFactory(deleteDialogId)}>
          <span>{m.common_delete()}</span>
        </MenuItem>
      </DropdownMenu>
      <DeleteTaskDialog dialogId={deleteDialogId} taskId={props.task.id} />
      <UpdateTaskDialog dialogId={updateDialogId} task={props.task} />
    </>
  );
};

type DeleteTaskDialogProps = {
  dialogId: string;
  taskId: string;
};

const DeleteTaskDialog: Component<DeleteTaskDialogProps> = (props) => {
  const store = useContext(BoardStoreContext);
  const [deleting, setDeleting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  let requestId = 0;

  const resetDialog = () => {
    requestId += 1;
    setDeleting(false);
    setError(null);
  };

  const onSave = async () => {
    if (deleting()) {
      return;
    }
    const currentRequestId = ++requestId;
    setDeleting(true);
    setError(null);
    try {
      const result = await store.deleteTask(props.taskId);
      if (currentRequestId !== requestId) {
        return;
      }
      if (result.ok) {
        closeDialog(props.dialogId);
      } else {
        setError(result.error);
      }
    } finally {
      if (currentRequestId === requestId) {
        setDeleting(false);
      }
    }
  };

  return (
    <AlertDialog
      description={m.common_confirm()}
      dialogId={props.dialogId}
      error={error() ?? undefined}
      isLoading={deleting()}
      onClose={resetDialog}
      onSave={() => void onSave()}
      title={m.tasks_forms_delete()}
      submitColor="warning"
      submitLabel={m.common_delete()}
    />
  );
};

type UpdateTaskDialogProps = {
  dialogId: string;
  task: Task;
};

const UpdateTaskDialog: Component<UpdateTaskDialogProps> = (props) => {
  const store = useContext(BoardStoreContext);

  const formId = createUniqueId();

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
      transformFormData(v.object({ text: taskTextSchema })),
      new FormData(form),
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
      const result = await store.updateTask(props.task.id, parsed.output.text);
      if (currentRequestId !== requestId) {
        return;
      }
      if (result.ok) {
        form.reset();
        closeDialog(props.dialogId);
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
    <Dialog id={props.dialogId} onClose={resetDialog}>
      <DialogBox>
        <DialogTitle>{m.tasks_forms_update()}</DialogTitle>
        <DialogDescription>{m.tasks_forms_update_description()}</DialogDescription>
        <form
          id={formId}
          ref={(element) => {
            formElement = element;
          }}
          onSubmit={onSubmit}
        >
          <Fieldset>
            <FormError message={issues()?.error ?? apiError() ?? undefined} />
            <TaskTextInput initialValue={props.task.text} issues={issues()} />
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
  );
};

type TaskTextInputProps = {
  issues?: FormIssues;
  initialValue?: string;
};

const TaskTextInput: Component<TaskTextInputProps> = (props) => {
  const fieldId = createUniqueId();
  const errorId = `${fieldId}-error`;

  return (
    <>
      <FieldsetLabel for={fieldId}>{m.tasks_fields_text()}</FieldsetLabel>
      <Input
        id={fieldId}
        name="text"
        required
        width="full"
        defaultValue={props.initialValue}
        {...getInvalidProps("text", props.issues, errorId)}
      />
      <FieldError id={errorId} message={props.issues?.errors?.text} />
    </>
  );
};
