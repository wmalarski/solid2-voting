import { ComponentProps } from "@solidjs/web";
import { decode } from "decode-formdata";
import {
  createEffect,
  createMemo,
  createSignal,
  createStore,
  createUniqueId,
  For,
  Loading,
  reconcile,
  type Component,
} from "solid-js";
import * as v from "valibot";
import { useI18n } from "~/integrations/i18n";
import { useSessionOrThrow } from "~/integrations/jazz/auth-provider";
import { TODO_TASK_STATUS } from "~/integrations/jazz/constants";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, BoardInstance } from "~/integrations/jazz/schema";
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
import { Fieldset } from "~/ui/fieldset/fieldset";
import { FormError } from "~/ui/form-error/form-error";
import { PencilIcon } from "~/ui/icons/pencil-icon";
import { PlusIcon } from "~/ui/icons/plus-icon";
import { TrashIcon } from "~/ui/icons/trash-icon";
import { List, ListRow } from "~/ui/list/list";
import { FormIssues, parseFormValidationError } from "~/ui/utils/forms";
import {
  BoardTasksTextarea,
  boardTasksTextareaSchema,
  BoardTitleInput,
  boardTitleInputSchema,
  BoardUsernameInput,
  boardUsernameInputSchema,
} from "./board-fields";
import { useBoardIdContext } from "./contexts/board-id-context";

export const BoardsList: Component = () => {
  const jazz = useJazzContext();

  const query = createMemo(() => app.boards);

  const [boards, setBoards] = createStore<BoardInstance[]>(() => jazz().all(query()), []);

  createEffect(
    () => ({ db: jazz(), query: query() }),
    ({ db, query }) => db.subscribeAll(query, (delta) => setBoards(reconcile(delta.all, "id"))),
  );

  return (
    <Loading>
      <CreateBoardDialog />
      <List>
        <For each={boards}>{(board) => <BoardsListItem board={board} />}</For>
      </List>
    </Loading>
  );
};

type BoardsListItemProps = {
  board: BoardInstance;
};

const BoardsListItem: Component<BoardsListItemProps> = (props) => {
  const { t } = useI18n();

  const [_boardId, { setBoard }] = useBoardIdContext();

  const onOpenClick = () => {
    setBoard(props.board.id);
  };

  return (
    <ListRow>
      {props.board.title}
      <Button type="button" onClick={onOpenClick} color="primary">
        {t("common.open")}
      </Button>
      <UpdateBoardDialog board={props.board} />
      <DeleteBoardDialog boardId={props.board.id} />
    </ListRow>
  );
};

const CreateBoardDialog: Component = () => {
  const { t } = useI18n();

  const jazz = useJazzContext();
  const session = useSessionOrThrow();
  const [_boardId, { setBoard }] = useBoardIdContext();

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit: ComponentProps<"form">["onSubmit"] = (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const parsed = v.safeParse(
      v.object({
        title: boardTitleInputSchema,
        username: boardUsernameInputSchema,
        tasks: boardTasksTextareaSchema,
      }),
      decode(formData),
    );

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    const userId = session().user_id;

    const result = jazz().transaction((tx) => {
      const board = tx.insert(app.boards, { title: parsed.output.title, ownerId: userId });
      const boardId = board.id;
      parsed.output.tasks.map((text) =>
        tx.insert(app.tasks, {
          boardId,
          status: TODO_TASK_STATUS,
          text,
        }),
      );
      tx.insert(app.participants, {
        boardId,
        lastActive: new Date(),
        name: parsed.output.username,
        userId,
      });
      return board;
    });

    closeDialog(dialogId);
    event.currentTarget.reset();

    setBoard(result.value.id);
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
              <BoardTitleInput issues={issues()} />
              <BoardUsernameInput issues={issues()} />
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

type DeleteBoardDialogProps = {
  boardId: string;
};

const DeleteBoardDialog: Component<DeleteBoardDialogProps> = (props) => {
  const { t } = useI18n();

  const jazz = useJazzContext();

  const dialogId = createUniqueId();

  const onSave = () => {
    jazz().delete(app.boards, props.boardId);
    closeDialog(dialogId);
  };

  return (
    <>
      <DialogTrigger
        aria-label={t("board.forms.delete")}
        color="warning"
        shape="circle"
        size="sm"
        for={dialogId}
      >
        <TrashIcon class="size-4" />
      </DialogTrigger>
      <AlertDialog
        description={t("common.confirm")}
        dialogId={dialogId}
        onSave={onSave}
        title={t("board.forms.delete")}
        submitColor="warning"
        submitLabel={t("common.delete")}
      />
    </>
  );
};

type UpdateBoardDialogProps = {
  board: BoardInstance;
};

const UpdateBoardDialog: Component<UpdateBoardDialogProps> = (props) => {
  const { t } = useI18n();

  const jazz = useJazzContext();

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit: ComponentProps<"form">["onSubmit"] = (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const parsed = v.safeParse(v.object({ title: boardTitleInputSchema }), decode(formData));

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    jazz().update(app.boards, props.board.id, parsed.output);

    closeDialog(dialogId);
  };

  return (
    <>
      <DialogTrigger color="secondary" for={dialogId}>
        <PencilIcon class="size-4" />
        {t("board.forms.update")}
      </DialogTrigger>
      <Dialog id={dialogId}>
        <DialogBox>
          <DialogTitle>{t("board.forms.update")}</DialogTitle>
          <DialogDescription>{t("board.forms.updateDescription")}</DialogDescription>
          <form id={formId} onSubmit={onSubmit}>
            <Fieldset>
              <FormError message={issues()?.error} />
              <BoardTitleInput initialValue={props.board.title} issues={issues()} />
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
