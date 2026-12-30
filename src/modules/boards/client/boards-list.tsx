import type { ComponentProps } from "@solidjs/web";
import { useNavigate } from "@solidjs/router";
import { decode } from "decode-formdata";
import {
  type Component,
  createSignal,
  createUniqueId,
  For,
  Match,
  Show,
  Switch,
  useContext,
} from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { getErrorMessage } from "~/integrations/api-client";
import { buildInviteJoinPath, parseInviteInput } from "~/modules/invites/client/invite-links";
import { participantNameSchema } from "~/modules/participants/contract";
import { SessionContext } from "~/modules/session/client/session-context";
import { Alert, AlertIcon } from "~/ui/alert/alert";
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
import { LinkIcon } from "~/ui/icons/link-icon";
import { PencilIcon } from "~/ui/icons/pencil-icon";
import { PlusIcon } from "~/ui/icons/plus-icon";
import { TrashIcon } from "~/ui/icons/trash-icon";
import { Input } from "~/ui/input/input";
import { List, ListRow } from "~/ui/list/list";
import { LoadingFallback } from "~/modules/fallbacks/client/loading-fallback";
import { getFormString, type FormIssues, parseFormValidationError } from "~/ui/utils/forms";
import {
  BoardTasksTextarea,
  boardTasksTextareaSchema,
  BoardTitleInput,
  BoardUsernameInput,
} from "./board-fields";
import { BoardInviteDialog } from "./board-invite-dialog";
import { BoardsContext } from "./contexts/boards-context";
import { boardTitleSchema, type BoardSummary } from "../contract";

function resetBoardFormDialog(
  form: HTMLFormElement | undefined,
  resetIssues: () => void,
  resetError: () => void,
) {
  resetIssues();
  resetError();
  form?.reset();
}

export const BoardsList: Component = () => {
  const boards = useContext(BoardsContext);
  const sessionUserId = useContext(SessionContext);

  return (
    <div class="flex flex-col gap-4 p-4">
      <h1 class="text-2xl font-semibold">{m.boards_title()}</h1>
      <header class="flex gap-2">
        <CreateBoardDialog />
        <JoinBoardDialog />
      </header>
      <Show when={boards.state.error}>
        {(error) => (
          <Alert color="error">
            <AlertIcon variant="error" />
            <span>{error()}</span>
            <Button type="button" size="sm" onClick={() => void boards.refresh()}>
              {m.common_retry()}
            </Button>
          </Alert>
        )}
      </Show>
      <Switch>
        <Match when={boards.state.status === "loading" && boards.state.boards.length === 0}>
          <LoadingFallback />
        </Match>
        <Match when={boards.state.status === "ready" && boards.state.boards.length === 0}>
          <p>{m.boards_empty()}</p>
        </Match>
        <Match when={boards.state.boards.length > 0}>
          <List>
            <For each={boards.state.boards}>
              {(board) => <BoardsListItem board={board} currentUserId={sessionUserId()} />}
            </For>
          </List>
        </Match>
      </Switch>
    </div>
  );
};

type BoardsListItemProps = {
  board: BoardSummary;
  currentUserId: string;
};

const BoardsListItem: Component<BoardsListItemProps> = (props) => {
  const navigate = useNavigate();
  const isOwner = () => props.board.ownerId === props.currentUserId;
  const boardPath = () => `/boards/${encodeURIComponent(props.board.id)}`;
  const onOpenClick: ComponentProps<"a">["onClick"] = (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey
    ) {
      return;
    }
    event.preventDefault();
    navigate(boardPath());
  };

  return (
    <ListRow>
      <span>{props.board.title}</span>
      <div class="flex items-center gap-2">
        <a href={boardPath()} class="btn btn-primary flex items-center gap-1" onClick={onOpenClick}>
          {m.common_open()}
        </a>
        <Show when={isOwner()}>
          <BoardInviteDialog boardId={props.board.id} />
          <UpdateBoardDialog board={props.board} />
          <DeleteBoardDialog boardId={props.board.id} />
        </Show>
      </div>
    </ListRow>
  );
};

const CreateBoardDialog: Component = () => {
  const boards = useContext(BoardsContext);
  const navigate = useNavigate();

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();
  const [apiError, setApiError] = createSignal<string | null>(null);
  const [submitting, setSubmitting] = createSignal(false);

  let formElement: HTMLFormElement | undefined;

  const onSubmit: ComponentProps<"form">["onSubmit"] = async (event) => {
    event.preventDefault();
    if (submitting()) {
      return;
    }
    const form = event.currentTarget;

    const parsed = v.safeParse(
      v.object({
        title: boardTitleSchema,
        username: participantNameSchema,
        tasks: boardTasksTextareaSchema,
      }),
      decode(new FormData(form)),
    );

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    setIssues(undefined);
    setApiError(null);
    setSubmitting(true);
    try {
      const boardId = await boards.createBoard(parsed.output);
      form.reset();
      closeDialog(dialogId);
      navigate(`/boards/${encodeURIComponent(boardId)}`);
    } catch (error) {
      setApiError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <DialogTrigger
        color="primary"
        for={dialogId}
        onClick={() =>
          resetBoardFormDialog(
            formElement,
            () => setIssues(undefined),
            () => setApiError(null),
          )
        }
      >
        <PlusIcon class="size-4" />
        {m.board_forms_create()}
      </DialogTrigger>
      <Dialog
        id={dialogId}
        onClose={() =>
          resetBoardFormDialog(
            formElement,
            () => setIssues(undefined),
            () => setApiError(null),
          )
        }
      >
        <DialogBox>
          <DialogTitle>{m.board_forms_create()}</DialogTitle>
          <DialogDescription>{m.board_forms_create_description()}</DialogDescription>
          <form
            id={formId}
            ref={(element) => {
              formElement = element;
            }}
            onSubmit={onSubmit}
          >
            <Fieldset>
              <FormError message={issues()?.error ?? apiError() ?? undefined} />
              <BoardTitleInput issues={issues()} />
              <BoardUsernameInput issues={issues()} />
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

const JoinBoardDialog: Component = () => {
  const navigate = useNavigate();

  const formId = createUniqueId();
  const dialogId = createUniqueId();
  const codeInputId = `${dialogId}-code`;
  const codeErrorId = `${dialogId}-code-error`;

  const [error, setError] = createSignal<string | null>(null);

  let formElement: HTMLFormElement | undefined;

  const resetDialog = () => {
    setError(null);
    formElement?.reset();
  };

  const onSubmit: ComponentProps<"form">["onSubmit"] = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const code = getFormString(formData, "code");
    const target = parseInviteInput(code);
    if (!target) {
      setError(m.boards_join_invalid());
      return;
    }

    setError(null);
    form.reset();
    closeDialog(dialogId);
    navigate(buildInviteJoinPath(target.boardId, target.secret));
  };

  return (
    <>
      <DialogTrigger color="secondary" for={dialogId} onClick={resetDialog}>
        <LinkIcon class="size-4" />
        {m.boards_join()}
      </DialogTrigger>
      <Dialog id={dialogId} onClose={resetDialog}>
        <DialogBox>
          <DialogTitle>{m.boards_join()}</DialogTitle>
          <DialogDescription>{m.boards_join_description()}</DialogDescription>
          <form
            id={formId}
            ref={(element) => {
              formElement = element;
            }}
            onSubmit={onSubmit}
          >
            <Fieldset>
              <FieldsetLabel for={codeInputId}>{m.boards_join_code()}</FieldsetLabel>
              <Input
                id={codeInputId}
                name="code"
                required
                width="full"
                aria-describedby={error() ? codeErrorId : undefined}
                aria-invalid={error() ? "true" : undefined}
              />
              <FieldError id={codeErrorId} message={error() ?? undefined} />
            </Fieldset>
          </form>
          <DialogActions>
            <DialogClose />
            <Button color="primary" form={formId} type="submit">
              {m.boards_join()}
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
  const boards = useContext(BoardsContext);

  const dialogId = createUniqueId();
  const [deleting, setDeleting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  const resetDialog = () => {
    setError(null);
  };

  const onSave = async () => {
    if (deleting()) {
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      await boards.deleteBoard(props.boardId);
      closeDialog(dialogId);
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <DialogTrigger
        aria-label={m.board_forms_delete()}
        color="warning"
        shape="circle"
        size="sm"
        for={dialogId}
        onClick={resetDialog}
      >
        <TrashIcon class="size-4" />
      </DialogTrigger>
      <AlertDialog
        description={m.common_confirm()}
        dialogId={dialogId}
        error={error() ?? undefined}
        isLoading={deleting()}
        onClose={resetDialog}
        onSave={() => void onSave()}
        title={m.board_forms_delete()}
        submitColor="warning"
        submitLabel={m.common_delete()}
      />
    </>
  );
};

type UpdateBoardDialogProps = {
  board: BoardSummary;
};

const UpdateBoardDialog: Component<UpdateBoardDialogProps> = (props) => {
  const boards = useContext(BoardsContext);

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();
  const [apiError, setApiError] = createSignal<string | null>(null);
  const [submitting, setSubmitting] = createSignal(false);

  let formElement: HTMLFormElement | undefined;

  const onSubmit: ComponentProps<"form">["onSubmit"] = async (event) => {
    event.preventDefault();
    if (submitting()) {
      return;
    }
    const form = event.currentTarget;

    const parsed = v.safeParse(v.object({ title: boardTitleSchema }), decode(new FormData(form)));

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    setIssues(undefined);
    setApiError(null);
    setSubmitting(true);
    try {
      await boards.renameBoard(props.board.id, parsed.output);
      form.reset();
      closeDialog(dialogId);
    } catch (error) {
      setApiError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <DialogTrigger
        color="secondary"
        for={dialogId}
        onClick={() =>
          resetBoardFormDialog(
            formElement,
            () => setIssues(undefined),
            () => setApiError(null),
          )
        }
      >
        <PencilIcon class="size-4" />
        {m.board_forms_update()}
      </DialogTrigger>
      <Dialog
        id={dialogId}
        onClose={() =>
          resetBoardFormDialog(
            formElement,
            () => setIssues(undefined),
            () => setApiError(null),
          )
        }
      >
        <DialogBox>
          <DialogTitle>{m.board_forms_update()}</DialogTitle>
          <DialogDescription>{m.board_forms_update_description()}</DialogDescription>
          <form
            id={formId}
            ref={(element) => {
              formElement = element;
            }}
            onSubmit={onSubmit}
          >
            <Fieldset>
              <FormError message={issues()?.error ?? apiError() ?? undefined} />
              <BoardTitleInput initialValue={props.board.title} issues={issues()} />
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
