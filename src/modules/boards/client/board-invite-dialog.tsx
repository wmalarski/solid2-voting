import type { ComponentProps } from "@solidjs/web";
import { type Component, createSignal, createUniqueId, onSettled, Show } from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { getErrorMessage, isAbortError } from "~/integrations/api-client";
import { BoardInvitesList } from "~/modules/invites/client/board-invites-list";
import { createBoardInvite } from "~/modules/invites/client/invite-api";
import { buildInviteJoinPath } from "~/modules/invites/client/invite-links";
import { createInviteCommandSchema, type Invite } from "~/modules/invites/contract";
import { Alert, AlertIcon } from "~/ui/alert/alert";
import { Button } from "~/ui/button/button";
import {
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "~/ui/dialog/dialog";
import { Fieldset, FieldsetLabel } from "~/ui/fieldset/fieldset";
import { getFormString } from "~/ui/utils/forms";
import { FormError } from "~/ui/form-error/form-error";
import { LinkIcon } from "~/ui/icons/link-icon";
import { Input } from "~/ui/input/input";

type InviteDialogProps = {
  boardId: string;
};

export const BoardInviteDialog: Component<InviteDialogProps> = (props) => {
  const dialogId = createUniqueId();
  const formId = createUniqueId();

  const [openToken, setOpenToken] = createSignal(0);
  const [createdInvites, setCreatedInvites] = createSignal<Invite[]>([]);
  const [formError, setFormError] = createSignal<string | null>(null);
  const [submitting, setSubmitting] = createSignal(false);
  const [createdUrl, setCreatedUrl] = createSignal<string | null>(null);
  const [copied, setCopied] = createSignal(false);
  const [copyError, setCopyError] = createSignal<string | null>(null);

  let formElement: HTMLFormElement | undefined;
  let disposed = false;
  let createController: AbortController | null = null;
  let createRequestId = 0;

  const resetFormState = () => {
    createRequestId += 1;
    createController?.abort();
    createController = null;
    setSubmitting(false);
    setCreatedInvites([]);
    setFormError(null);
    setCopyError(null);
    setCreatedUrl(null);
    setCopied(false);
    formElement?.reset();
  };

  const onClose: ComponentProps<"dialog">["onClose"] = (event) => {
    if (event.currentTarget instanceof HTMLDialogElement && event.currentTarget.open) {
      return;
    }
    resetFormState();
    setOpenToken(0);
  };

  onSettled(() => () => {
    disposed = true;
    createController?.abort();
  });

  const onTriggerClick = () => {
    resetFormState();
    setOpenToken((current) => current + 1);
  };

  const onSubmit: ComponentProps<"form">["onSubmit"] = async (event) => {
    event.preventDefault();
    if (submitting()) {
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    const maxUsesRaw = getFormString(formData, "maxUses");
    const expiresRaw = getFormString(formData, "expiresAt");

    setFormError(null);

    const parsed = v.safeParse(createInviteCommandSchema, {
      maxUses: maxUsesRaw === "" ? null : Number(maxUsesRaw),
      validTo: expiresRaw === "" ? null : Date.parse(expiresRaw),
    });
    if (!parsed.success) {
      setFormError(parsed.issues[0]?.message ?? m.validation_invalid());
      return;
    }
    const { maxUses = null, validTo = null } = parsed.output;
    if (validTo !== null && validTo <= Date.now()) {
      setFormError(m.invites_expires_at_invalid());
      return;
    }

    const requestId = ++createRequestId;
    const controller = new AbortController();
    createController?.abort();
    createController = controller;
    setSubmitting(true);
    try {
      const result = await createBoardInvite(
        props.boardId,
        { maxUses, validTo },
        controller.signal,
      );
      if (disposed || requestId !== createRequestId) {
        return;
      }
      const url = `${window.location.origin}${buildInviteJoinPath(props.boardId, result.secret)}`;
      setCreatedUrl(url);
      setCopied(false);
      setCopyError(null);
      setCreatedInvites((current) => [result.invite, ...current]);
      form.reset();
    } catch (error) {
      if (disposed || requestId !== createRequestId || isAbortError(error)) {
        return;
      }
      setFormError(getErrorMessage(error));
    } finally {
      if (createController === controller) {
        createController = null;
      }
      if (!disposed && requestId === createRequestId) {
        setSubmitting(false);
      }
    }
  };

  const onCopy = async () => {
    const url = createdUrl();
    if (!url) {
      return;
    }
    setCopyError(null);
    setCopied(false);
    try {
      await navigator.clipboard.writeText(url);
      if (disposed) {
        return;
      }
      setCopied(true);
    } catch (error) {
      if (disposed) {
        return;
      }
      setCopyError(getErrorMessage(error));
    }
  };

  return (
    <>
      <DialogTrigger color="secondary" for={dialogId} onClick={onTriggerClick}>
        <LinkIcon class="size-4" />
        {m.invites_manage()}
      </DialogTrigger>
      <Dialog id={dialogId} onClose={onClose}>
        <DialogBox>
          <DialogTitle>{m.invites_title()}</DialogTitle>
          <DialogDescription>{m.invites_description()}</DialogDescription>

          <Show when={createdUrl()}>
            {(url) => (
              <div class="flex flex-col gap-2">
                <Alert color="success">
                  <AlertIcon variant="success" />
                  <span>{m.invites_created()}</span>
                </Alert>
                <div class="flex gap-2">
                  <Input readonly width="full" value={url()} aria-label={m.invites_link()} />
                  <Button type="button" color="primary" onClick={() => void onCopy()}>
                    {copied() ? m.invites_copied() : m.invites_copy()}
                  </Button>
                </div>
                <FormError message={copyError() ?? undefined} />
              </div>
            )}
          </Show>

          <FormError message={formError() ?? undefined} />
          <form
            id={formId}
            ref={(element) => {
              formElement = element;
            }}
            onSubmit={onSubmit}
          >
            <Fieldset>
              <FieldsetLabel for={`${dialogId}-max-uses`}>{m.invites_max_uses()}</FieldsetLabel>
              <Input
                id={`${dialogId}-max-uses`}
                name="maxUses"
                type="number"
                min={1}
                max={100_000}
                width="full"
              />
              <FieldsetLabel for={`${dialogId}-expires-at`}>{m.invites_expires_at()}</FieldsetLabel>
              <Input
                id={`${dialogId}-expires-at`}
                name="expiresAt"
                type="datetime-local"
                width="full"
              />
              <Button
                color="primary"
                type="submit"
                isLoading={submitting()}
                disabled={submitting()}
              >
                {m.invites_create()}
              </Button>
            </Fieldset>
          </form>

          <Show when={openToken()} keyed>
            <BoardInvitesList boardId={props.boardId} createdInvites={createdInvites()} />
          </Show>

          <DialogActions>
            <DialogClose />
          </DialogActions>
        </DialogBox>
        <DialogBackdrop />
      </Dialog>
    </>
  );
};
