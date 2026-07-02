import { ComponentProps } from "@solidjs/web";
import { decode } from "decode-formdata";
import {
  Component,
  createEffect,
  createMemo,
  createSignal,
  createStore,
  createUniqueId,
  For,
  reconcile,
} from "solid-js";
import * as v from "valibot";
import { useI18n } from "~/integrations/i18n";
import { TODO_TASK_STATUS } from "~/integrations/jazz/constants";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, TaskInstance } from "~/integrations/jazz/schema";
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
import { List, ListRow } from "~/ui/list/list";
import { FormIssues, parseFormValidationError } from "~/ui/utils/forms";
import { BoardTasksTextarea, boardTasksTextareaSchema } from "./board-fields";
import { useBoardContext } from "./contexts/board-context";
import { TaskActionMenu } from "./task-action-menu";

export const ReadyTasksColumn: Component = () => {
  const jazz = useJazzContext();
  const board = useBoardContext();

  const query = createMemo(() => {
    const resolvedBoard = board();
    const activeTaskId = resolvedBoard.activeTaskId;
    const idFilter = activeTaskId ? ({ id: { ne: activeTaskId } } as const) : {};
    return app.tasks.where({ status: TODO_TASK_STATUS, boardId: resolvedBoard.id, ...idFilter });
  });

  const [tasks, setTasks] = createStore<TaskInstance[]>(() => jazz().all(query()), []);

  createEffect(
    () => ({ db: jazz(), query: query() }),
    ({ query, db }) => db.subscribeAll(query, (delta) => setTasks(reconcile(delta.all, "id"))),
  );

  return (
    <div>
      <InsertTasksDialog />
      <List>
        <For each={tasks}>{(task) => <ReadTaskListItem task={task} />}</For>
      </List>
    </div>
  );
};

type ReadTaskListItemProps = {
  task: TaskInstance;
};

const ReadTaskListItem: Component<ReadTaskListItemProps> = (props) => {
  const { t } = useI18n();

  const jazz = useJazzContext();
  const board = useBoardContext();

  const onVoteClick = () => {
    jazz().update(app.boards, board().id, { activeTaskId: props.task.id });
  };

  return (
    <ListRow>
      <pre>{JSON.stringify(props.task, null, 2)}</pre>
      <Button onClick={onVoteClick} disabled={Boolean(board().activeTaskId)} type="button">
        {t("tasks.voting.vote")}
        <ArrowRightIcon class="size-4" />
      </Button>
      <TaskActionMenu task={props.task} />
    </ListRow>
  );
};

const InsertTasksDialog: Component = () => {
  const { t } = useI18n();

  const jazz = useJazzContext();
  const board = useBoardContext();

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

    const boardId = board().id;

    jazz().transaction((tx) => {
      return parsed.output.tasks.map((text) =>
        tx.insert(app.tasks, { boardId: boardId, status: TODO_TASK_STATUS, text }),
      );
    });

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
