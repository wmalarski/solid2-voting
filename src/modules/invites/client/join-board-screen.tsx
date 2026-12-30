import type { ComponentProps } from "@solidjs/web";
import { useNavigate, useParams } from "@solidjs/router";
import {
  type Component,
  createMemo,
  createSignal,
  createUniqueId,
  Errored,
  Loading,
  Match,
  onCleanup,
  Switch,
  useContext,
} from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { ApiError, getErrorMessage, isAbortError } from "~/integrations/api-client";
import { BoardUsernameInput } from "~/modules/boards/client/board-fields";
import { BoardsContext } from "~/modules/boards/client/contexts/boards-context";
import { participantNameSchema } from "~/modules/participants/contract";
import { ErrorFallback } from "~/modules/fallbacks/client/error-fallback";
import { LoadingFallback } from "~/modules/fallbacks/client/loading-fallback";
import { Alert, AlertIcon } from "~/ui/alert/alert";
import { Button } from "~/ui/button/button";
import { Fieldset } from "~/ui/fieldset/fieldset";
import { FormError } from "~/ui/form-error/form-error";
import { type FormIssues, parseFormValidationError, transformFormData } from "~/ui/utils/forms";
import { fetchInvitePreview } from "./invite-api";
import type { InvitePreview } from "../contract";

type InvitePreviewResult =
  | { status: "invalid" }
  | { status: "error"; message: string }
  | { status: "ok"; preview: InvitePreview };

export const JoinBoardScreen: Component = () => {
  const params = useParams<{ boardId: string; token: string }>();

  const preview = createMemo(
    async (): Promise<InvitePreviewResult> => {
      const boardId = params.boardId;
      const token = params.token;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      try {
        const value = await fetchInvitePreview(boardId, token, controller.signal);
        return { status: "ok", preview: value };
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }
        if (
          error instanceof ApiError &&
          (error.code === "invite_invalid" ||
            error.code === "not_found" ||
            error.code === "bad_request")
        ) {
          return { status: "invalid" };
        }
        return { status: "error", message: getErrorMessage(error) };
      }
    },
    { name: "invitePreview" },
  );

  const renderPreview = (result: InvitePreviewResult) => {
    if (result.status === "invalid") {
      return <InviteMessage message={m.invites_invalid()} />;
    }
    if (result.status === "error") {
      return <InviteMessage message={m.error_description({ message: result.message })} />;
    }
    return (
      <JoinBoardForm
        boardId={params.boardId}
        token={params.token}
        boardTitle={result.preview.board.title}
      />
    );
  };

  return (
    <Errored fallback={ErrorFallback}>
      <Loading on={`${params.boardId}/${params.token}`} fallback={<LoadingFallback />}>
        <Switch>
          <Match when={preview()} keyed>
            {(result) => renderPreview(result)}
          </Match>
        </Switch>
      </Loading>
    </Errored>
  );
};

type InviteMessageProps = {
  message: string;
};

const InviteMessage: Component<InviteMessageProps> = (props) => {
  const navigate = useNavigate();

  return (
    <div class="flex flex-col items-center gap-4 p-8">
      <Alert color="error">
        <AlertIcon variant="error" />
        <span>{props.message}</span>
      </Alert>
      <Button type="button" color="primary" onClick={() => navigate("/")}>
        {m.boards_back()}
      </Button>
    </div>
  );
};

type JoinBoardFormProps = {
  boardId: string;
  token: string;
  boardTitle: string;
};

const JoinBoardForm: Component<JoinBoardFormProps> = (props) => {
  const boards = useContext(BoardsContext);
  const navigate = useNavigate();
  const formId = createUniqueId();

  const [issues, setIssues] = createSignal<FormIssues>();
  const [error, setError] = createSignal<string | null>(null);
  const [submitting, setSubmitting] = createSignal(false);

  const onSubmit: ComponentProps<"form">["onSubmit"] = async (event) => {
    event.preventDefault();
    if (submitting()) {
      return;
    }
    const form = event.currentTarget;
    const parsed = v.safeParse(
      transformFormData(v.object({ username: participantNameSchema })),
      new FormData(form),
    );

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    setIssues(undefined);
    setError(null);
    setSubmitting(true);
    try {
      await boards.joinBoard(props.boardId, props.token, parsed.output.username);
      form.reset();
      navigate(`/boards/${encodeURIComponent(props.boardId)}`);
    } catch (joinError) {
      if (joinError instanceof ApiError && joinError.code === "invite_invalid") {
        setError(m.invites_invalid());
      } else {
        setError(getErrorMessage(joinError));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div class="flex justify-center p-8">
      <div class="flex w-full max-w-md flex-col gap-4">
        <h1 class="text-2xl font-semibold">{m.join_title({ title: props.boardTitle })}</h1>
        <p>{m.join_description()}</p>
        <form id={formId} onSubmit={onSubmit}>
          <Fieldset>
            <FormError message={issues()?.error ?? error() ?? undefined} />
            <BoardUsernameInput issues={issues()} />
          </Fieldset>
        </form>
        <div class="flex justify-end gap-2">
          <Button type="button" onClick={() => navigate("/")}>
            {m.common_cancel()}
          </Button>
          <Button
            color="primary"
            form={formId}
            type="submit"
            isLoading={submitting()}
            disabled={submitting()}
          >
            {m.join_submit()}
          </Button>
        </div>
      </div>
    </div>
  );
};
