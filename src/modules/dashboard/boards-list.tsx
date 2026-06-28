import { ComponentProps } from "@solidjs/web";
import { decode } from "decode-formdata";
import { createSignal, createUniqueId, For, Loading, type Component } from "solid-js";
import * as v from "valibot";
import { useI18n } from "~/integrations/i18n";
import { createJazzResourceSubscription } from "~/integrations/jazz/create-jazz-resource-subscription";
import { useJazzAccount } from "~/integrations/jazz/provider";
import {
  BoardInstance,
  BoardSchema,
  BoardsListInstance,
  BoardsListSchema,
  PARTICIPANTS_FEED_TYPE,
  ParticipantsFeedSchema,
} from "~/integrations/jazz/schema";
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
import { PlusIcon } from "~/ui/icons/plus-icon";

import { Group } from "jazz-tools";
import { createCurrentDate } from "~/integrations/jazz/create-current-date";
import { mapTextArrayToTasks } from "~/integrations/jazz/utils";
import { AlertDialog } from "~/ui/alert-dialog/alert-dialog";
import { Fieldset } from "~/ui/fieldset/fieldset";
import { FormError } from "~/ui/form-error/form-error";
import { PencilIcon } from "~/ui/icons/pencil-icon";
import { TrashIcon } from "~/ui/icons/trash-icon";
import { List, ListRow } from "~/ui/list/list";
import { FormIssues, parseFormValidationError } from "~/ui/utils/forms";
import {
  BoardTasksTextarea,
  boardTasksTextareaSchema,
  BoardTitleInput,
  boardTitleInputSchema,
} from "./board-fields";
import { useBoardIdContext } from "./contexts/board-id-context";

export const BoardsList: Component = () => {
  const account = useJazzAccount();

  const boards = createJazzResourceSubscription(() => {
    const boardsId = account().root.boards.$jazz.id;
    return {
      id: boardsId,
      key: `BOARDS_LIST_${boardsId}`,
      options: { resolve: false },
      schema: BoardsListSchema,
    };
  });

  return (
    <Loading>
      <CreateBoardDialog />
      <List>
        <For each={boards()}>
          {(board) => <BoardsListItem boards={boards()} boardId={board.$jazz.id} />}
        </For>
      </List>
    </Loading>
  );
};

type BoardsListItemProps = {
  boardId: string;
  boards: BoardsListInstance;
};

const BoardsListItem: Component<BoardsListItemProps> = (props) => {
  const { t } = useI18n();

  const [_boardId, { setBoard }] = useBoardIdContext();

  const board = createJazzResourceSubscription(() => ({
    id: props.boardId,
    key: `BOARD_ITEM_${props.boardId}`,
    options: { resolve: false },
    schema: BoardSchema,
  }));

  const onOpenClick = () => {
    setBoard(props.boardId);
  };

  return (
    <ListRow>
      {board()?.title}
      <Button type="button" onClick={onOpenClick} color="primary">
        {t("common.open")}
      </Button>
      <UpdateBoardDialog board={board()} />
      <DeleteBoardDialog boards={props.boards} boardId={props.boardId} />
    </ListRow>
  );
};

const CreateBoardDialog: Component = () => {
  const { t } = useI18n();

  const [_boardId, { setBoard }] = useBoardIdContext();

  const date = createCurrentDate();
  const account = useJazzAccount();

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit: ComponentProps<"form">["onSubmit"] = (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const parsed = v.safeParse(
      v.object({
        title: boardTitleInputSchema,
        tasks: boardTasksTextareaSchema,
      }),
      decode(formData),
    );

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    const accountValue = account();
    const group = Group.create({ owner: accountValue });

    const participants = ParticipantsFeedSchema.create([], {
      owner: group,
      unique: {
        date: date(),
        origin: globalThis.location.origin,
        type: PARTICIPANTS_FEED_TYPE,
      },
    });

    const board = BoardSchema.create(
      {
        participants,
        tasks: mapTextArrayToTasks(parsed.output.tasks),
        title: parsed.output.title,
      },
      { owner: group },
    );

    const boardId = board.$jazz.id;
    accountValue.root.boards.$jazz.push(board);

    closeDialog(dialogId);
    event.currentTarget.reset();

    setBoard(boardId);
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
  boards: BoardsListInstance;
};

const DeleteBoardDialog: Component<DeleteBoardDialogProps> = (props) => {
  const { t } = useI18n();

  const dialogId = createUniqueId();

  const onSave = () => {
    closeDialog(dialogId);
    props.boards.$jazz.remove((board) => board.$jazz.id === props.boardId);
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

    props.board.$jazz.set("title", parsed.output.title);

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
