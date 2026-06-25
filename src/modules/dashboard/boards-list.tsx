import { ComponentProps } from "@solidjs/web";
import { decode } from "decode-formdata";
import { createSignal, createUniqueId, For, Loading, type Component } from "solid-js";
import * as v from "valibot";
import { useI18n } from "~/integrations/i18n";
import { createJazzResourceSubscription } from "~/integrations/jazz/create-jazz-resource-subscription";
import { useJazzAccount } from "~/integrations/jazz/provider";
import {
  BoardSchema,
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
import { Fieldset } from "~/ui/fieldset/fieldset";
import { FormError } from "~/ui/form-error/form-error";
import { List, ListRow } from "~/ui/list/list";
import { FormIssues, parseFormValidationError } from "~/ui/utils/forms";
import {
  BoardTasksTextarea,
  boardTasksTextareaSchema,
  BoardTitleInput,
  boardTitleInputSchema,
} from "./board-fields";

export const BoardsList: Component = () => {
  const account = useJazzAccount();

  const boards = createJazzResourceSubscription(() => {
    const boardsId = account().root.boards.$jazz.id;
    return {
      id: boardsId,
      key: `BOARDS_LIST_${boardsId}`,
      // options: { resolve: false },
      schema: BoardsListSchema,
    };
  });

  return (
    <Loading>
      <CreateBoardDialog />
      <List>
        <For each={boards()}>{(board) => <BoardsListItem boardId={board.$jazz.id} />}</For>
      </List>
    </Loading>
  );
};

type BoardsListItemProps = {
  boardId: string;
};

const BoardsListItem: Component<BoardsListItemProps> = (props) => {
  const board = createJazzResourceSubscription(() => ({
    id: props.boardId,
    key: `BOARD_ITEM_${props.boardId}`,
    // options: { resolve: false },
    schema: BoardSchema,
  }));

  return <ListRow>{board()?.title}</ListRow>;
};

const CreateBoardDialog: Component = () => {
  const { t } = useI18n();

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
        tasks: parsed.output.tasks.map((text) => ({ text, votes: [], status: "todo" })),
        title: parsed.output.title,
      },
      { owner: group },
    );

    // const boardId = board.$jazz.id;
    accountValue.root.boards.$jazz.push(board);

    closeDialog(dialogId);
    event.currentTarget.reset();
  };

  return (
    <>
      <DialogTrigger color="primary" for={dialogId}>
        <PlusIcon class="size-4" />
        {t("board.createBoard")}
      </DialogTrigger>
      <Dialog id={dialogId}>
        <DialogBox>
          <DialogTitle>{t("board.createBoard")}</DialogTitle>
          <DialogDescription>{t("board.createBoardDescription")}</DialogDescription>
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
