import { ComponentProps } from "@solidjs/web";
import { decode } from "decode-formdata";
import { Component, createMemo, createSignal, createUniqueId, For } from "solid-js";
import * as v from "valibot";
import { useI18n } from "~/integrations/i18n";
import { mapTextArrayToTasks } from "~/integrations/jazz/utils";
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
import { PlusIcon } from "~/ui/icons/plus-icon";
import { List, ListRow } from "~/ui/list/list";
import { FormIssues, parseFormValidationError } from "~/ui/utils/forms";
import { BoardTasksTextarea, boardTasksTextareaSchema } from "./board-fields";
import { TaskModel } from "./contexts/board-models";
import { useBoardStateContext } from "./contexts/board-state-context";

export const TasksGrid: Component = () => {
  return (
    <div class="grid grid-cols-3">
      <ReadyTasksColumn />
      <CurrentTaskColumn />
      <FinishedTasksColumn />
    </div>
  );
};

const ReadyTasksColumn: Component = () => {
  const boardStateContext = useBoardStateContext();

  return (
    <div>
      <InsertTasksDialog />
      <pre>{JSON.stringify(boardStateContext.store.tasks, null, 2)}</pre>
      <List>
        <For each={boardStateContext.store.tasks.filter((task) => task.status === "todo")}>
          {(task) => <ReadTaskListItem task={task} />}
        </For>
      </List>
    </div>
  );
};

type ReadTaskListItemProps = {
  task: TaskModel;
};

const ReadTaskListItem: Component<ReadTaskListItemProps> = (props) => {
  return (
    <ListRow>
      <pre>{JSON.stringify(props.task, null, 2)}</pre>
    </ListRow>
  );
};

const InsertTasksDialog: Component = () => {
  const { t } = useI18n();

  const boardStateContext = useBoardStateContext();

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit: ComponentProps<"form">["onSubmit"] = (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const parsed = v.safeParse(v.object({ tasks: boardTasksTextareaSchema }), decode(formData));

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    const boardValue = boardStateContext.board();

    boardValue.tasks.$jazz.push(...mapTextArrayToTasks(parsed.output.tasks));

    closeDialog(dialogId);
    event.currentTarget.reset();
  };

  return (
    <>
      <DialogTrigger color="primary" for={dialogId}>
        <PlusIcon class="size-4" />
        {t("board.forms.create")}
      </DialogTrigger>
      <Dialog id={dialogId}>
        <DialogBox>
          <DialogTitle>{t("board.forms.create")}</DialogTitle>
          <DialogDescription>{t("board.forms.createDescription")}</DialogDescription>
          <form id={formId} onSubmit={onSubmit}>
            <Fieldset>
              <FormError message={issues()?.error} />
              <BoardTasksTextarea issues={issues()} />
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

const CurrentTaskColumn: Component = () => {
  const boardStateContext = useBoardStateContext();

  const currentTask = createMemo(() => {
    const currentTaskId = boardStateContext.store.currentTaskId;
    return boardStateContext.store.tasks.find((task) => task.id === currentTaskId);
  });

  return (
    <div>
      <pre>{JSON.stringify(currentTask, null, 2)}</pre>
    </div>
  );
};

const FinishedTasksColumn: Component = () => {
  const boardStateContext = useBoardStateContext();

  return (
    <div>
      <List>
        <For each={boardStateContext.store.tasks.filter((task) => task.status === "done")}>
          {(task) => <FinishedTaskListItem task={task} />}
        </For>
      </List>
    </div>
  );
};

type FinishedTaskListItemProps = {
  task: TaskModel;
};

const FinishedTaskListItem: Component<FinishedTaskListItemProps> = (props) => {
  return (
    <ListRow>
      <pre>{JSON.stringify(props.task, null, 2)}</pre>
    </ListRow>
  );
};
