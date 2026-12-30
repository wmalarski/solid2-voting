import type { ComponentProps } from "@solidjs/web";
import { type Component, createSignal, createUniqueId } from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, type TaskInstance } from "~/integrations/jazz/app";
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

type TaskActionMenuProps = {
  task: TaskInstance;
};

export const TaskActionMenu: Component<TaskActionMenuProps> = (props) => {
  const anchorName = createUniqueId();
  const popoverTarget = createUniqueId();

  const deleteDialogId = createUniqueId();
  const updateDialogId = createUniqueId();

  const onMenuClickFactory = (dialogId: string) => () => {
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
      <DropdownMenu anchorName={anchorName} id={popoverTarget}>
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
  const jazz = useJazzContext();

  const onSave = () => {
    jazz().delete(app.tasks, props.taskId);
    closeDialog(props.dialogId);
  };

  return (
    <AlertDialog
      description={m.common_confirm()}
      dialogId={props.dialogId}
      onSave={onSave}
      title={m.tasks_forms_delete()}
      submitColor="warning"
      submitLabel={m.common_delete()}
    />
  );
};

type UpdateTaskDialogProps = {
  dialogId: string;
  task: TaskInstance;
};

const UpdateTaskDialog: Component<UpdateTaskDialogProps> = (props) => {
  const jazz = useJazzContext();

  const formId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit: ComponentProps<"form">["onSubmit"] = (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const parsed = v.safeParse(
      transformFormData(v.object({ text: taskTextInputSchema })),
      formData,
    );

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    jazz().update(app.tasks, props.task.id, parsed.output);

    closeDialog(props.dialogId);
  };

  return (
    <Dialog id={props.dialogId}>
      <DialogBox>
        <DialogTitle>{m.board_forms_update()}</DialogTitle>
        <DialogDescription>{m.board_forms_update_description()}</DialogDescription>
        <form id={formId} onSubmit={onSubmit}>
          <Fieldset>
            <FormError message={issues()?.error} />
            <TaskTextInput initialValue={props.task.text} issues={issues()} />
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
  );
};

const taskTextInputSchema = v.string();

type TaskTextInputProps = {
  issues?: FormIssues;
  initialValue?: string;
};

const TaskTextInput: Component<TaskTextInputProps> = (props) => {
  return (
    <>
      <FieldsetLabel for="text">{m.tasks_fields_text()}</FieldsetLabel>
      <Input
        id="text"
        name="text"
        required
        width="full"
        value={props.initialValue}
        {...getInvalidProps("text", props.issues)}
      />
      <FieldError id="text-error" message={props.issues?.errors?.text} />
    </>
  );
};
