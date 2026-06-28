import { ComponentProps } from "@solidjs/web";
import { Component, createSignal, createUniqueId } from "solid-js";
import * as v from "valibot";
import { useI18n } from "~/integrations/i18n";
import { TaskInstance } from "~/integrations/jazz/schema";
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
import { Input } from "~/ui/input/input";
import { MenuItem } from "~/ui/menu/menu";
import {
  FormIssues,
  getInvalidProps,
  parseFormValidationError,
  transformFormData,
} from "~/ui/utils/forms";
import { useBoardStateContext } from "./contexts/board-state-context";

type TaskActionMenuProps = {
  task: TaskInstance;
};

export const TaskActionMenu: Component<TaskActionMenuProps> = (props) => {
  const { t } = useI18n();

  const anchorName = createUniqueId();
  const popoverTarget = createUniqueId();

  const deleteDialogId = createUniqueId();
  const updateDialogId = createUniqueId();

  const onMenuClickFactory = (dialogId: string) => () => {
    openDialog(dialogId);
  };

  return (
    <>
      <DropdownTrigger anchorName={anchorName} popovertarget={popoverTarget}>
        {t("common.open")}
      </DropdownTrigger>
      <DropdownMenu anchorName={anchorName} id={popoverTarget}>
        <MenuItem onClick={onMenuClickFactory(updateDialogId)}>{t("common.update")}</MenuItem>
        <MenuItem onClick={onMenuClickFactory(deleteDialogId)}>{t("common.delete")}</MenuItem>
      </DropdownMenu>
      <DeleteTaskDialog dialogId={deleteDialogId} taskId={props.task.$jazz.id} />
      <UpdateTaskDialog dialogId={updateDialogId} task={props.task} />
    </>
  );
};

type DeleteTaskDialogProps = {
  dialogId: string;
  taskId: string;
};

const DeleteTaskDialog: Component<DeleteTaskDialogProps> = (props) => {
  const { t } = useI18n();

  const boardStateContext = useBoardStateContext();

  const onSave = () => {
    closeDialog(props.dialogId);
    boardStateContext.board().tasks.$jazz.remove((task) => task.$jazz.id === props.taskId);
  };

  return (
    <AlertDialog
      description={t("common.confirm")}
      dialogId={props.dialogId}
      onSave={onSave}
      title={t("tasks.forms.delete")}
      submitColor="warning"
      submitLabel={t("common.delete")}
    />
  );
};

type UpdateTaskDialogProps = {
  dialogId: string;
  task: TaskInstance;
};

const UpdateTaskDialog: Component<UpdateTaskDialogProps> = (props) => {
  const { t } = useI18n();

  const formId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit: ComponentProps<"form">["onSubmit"] = (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const parsed = v.safeParse(
      transformFormData(v.object({ text: tasKTextInputSchema })),
      formData,
    );

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    props.task.$jazz.set("text", parsed.output.text);

    closeDialog(props.dialogId);
  };

  return (
    <Dialog id={props.dialogId}>
      <DialogBox>
        <DialogTitle>{t("board.forms.update")}</DialogTitle>
        <DialogDescription>{t("board.forms.updateDescription")}</DialogDescription>
        <form id={formId} onSubmit={onSubmit}>
          <Fieldset>
            <FormError message={issues()?.error} />
            <TaskTextInput initialValue={props.task.text} issues={issues()} />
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
  );
};

const tasKTextInputSchema = v.string();

type TaskTextInputProps = {
  issues?: FormIssues;
  initialValue?: string;
};

const TaskTextInput: Component<TaskTextInputProps> = (props) => {
  const { t } = useI18n();

  return (
    <>
      <FieldsetLabel for="text">{t("tasks.fields.text")}</FieldsetLabel>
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
