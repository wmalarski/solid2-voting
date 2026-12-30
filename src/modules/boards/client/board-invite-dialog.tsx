import type { ComponentProps } from "@solidjs/web";
import {
  type Component,
  createEffect,
  createSignal,
  createUniqueId,
  For,
  Match,
  onSettled,
  Show,
  Switch,
} from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { getErrorMessage, isAbortError } from "~/integrations/api-client";
import { buildInviteJoinPath } from "~/modules/invites/client/invite-links";
import {
  createBoardInvite,
  fetchBoardInvites,
  revokeBoardInvite,
} from "~/modules/invites/client/invite-api";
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
import { List, ListRow } from "~/ui/list/list";
import { LoadingSpinner } from "~/ui/loading/loading";

type InviteStatus = "active" | "expired" | "exhausted" | "revoked";

type InviteDialogProps = {
  boardId: string;
};

function getInviteStatus(invite: Invite, now: number): InviteStatus {
  if (invite.revokedAt !== null) {
    return "revoked";
  }
  if (invite.validTo !== null && invite.validTo <= now) {
    return "expired";
  }
  if (invite.maxUses !== null && invite.uses >= invite.maxUses) {
    return "exhausted";
  }
  return "active";
}

export const BoardInviteDialog: Component<InviteDialogProps> = (props) => {
  const dialogId = createUniqueId();
  const formId = createUniqueId();

  const [invites, setInvites] = createSignal<Invite[]>([]);
  const [loading, setLoading] = createSignal(false);
  const [listError, setListError] = createSignal<string | null>(null);
  const [formError, setFormError] = createSignal<string | null>(null);
  const [submitting, setSubmitting] = createSignal(false);
  const [revokingIds, setRevokingIds] = createSignal<ReadonlySet<string>>(new Set());
  const [createdUrl, setCreatedUrl] = createSignal<string | null>(null);
  const [copied, setCopied] = createSignal(false);
  const [copyError, setCopyError] = createSignal<string | null>(null);

  let formElement: HTMLFormElement | undefined;
  let disposed = false;
  let loadController: AbortController | null = null;
  let loadRequestId = 0;
  let createController: AbortController | null = null;
  let createRequestId = 0;
  const revokeControllers = new Map<string, AbortController>();

  const setRevoking = (inviteId: string, revoking: boolean) => {
    setRevokingIds((current) => {
      const next = new Set(current);
      if (revoking) {
        next.add(inviteId);
      } else {
        next.delete(inviteId);
      }
      return next;
    });
  };

  const resetDialog = () => {
    loadRequestId += 1;
    loadController?.abort();
    loadController = null;
    createRequestId += 1;
    createController?.abort();
    createController = null;
    for (const controller of revokeControllers.values()) {
      controller.abort();
    }
    revokeControllers.clear();
    setSubmitting(false);
    setLoading(false);
    setInvites([]);
    setListError(null);
    setFormError(null);
    setCopyError(null);
    setCreatedUrl(null);
    setCopied(false);
    setRevokingIds(new Set<string>());
    formElement?.reset();
  };

  onSettled(() => () => {
    disposed = true;
    loadController?.abort();
    createController?.abort();
    for (const controller of revokeControllers.values()) {
      controller.abort();
    }
    revokeControllers.clear();
  });

  const loadInvites = async () => {
    const requestId = ++loadRequestId;
    loadController?.abort();
    const controller = new AbortController();
    loadController = controller;
    setLoading(true);
    setListError(null);
    try {
      const nextInvites = await fetchBoardInvites(props.boardId, controller.signal);
      if (disposed || requestId !== loadRequestId) {
        return;
      }
      setInvites(nextInvites);
    } catch (error) {
      if (disposed || requestId !== loadRequestId || isAbortError(error)) {
        return;
      }
      setListError(getErrorMessage(error));
    } finally {
      if (loadController === controller) {
        loadController = null;
      }
      if (!disposed && requestId === loadRequestId) {
        setLoading(false);
      }
    }
  };

  const onTriggerClick = () => {
    resetDialog();
    void loadInvites();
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
      setInvites((current) => [result.invite, ...current]);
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

  const onRevoke = async (inviteId: string) => {
    if (revokingIds().has(inviteId)) {
      return;
    }
    revokeControllers.get(inviteId)?.abort();
    const controller = new AbortController();
    revokeControllers.set(inviteId, controller);
    setRevoking(inviteId, true);
    setListError(null);
    try {
      const revoked = await revokeBoardInvite(props.boardId, inviteId, controller.signal);
      if (disposed || revokeControllers.get(inviteId) !== controller) {
        return;
      }
      setInvites((current) =>
        current.map((invite) => (invite.id === revoked.id ? revoked : invite)),
      );
    } catch (error) {
      if (disposed || revokeControllers.get(inviteId) !== controller || isAbortError(error)) {
        return;
      }
      setListError(getErrorMessage(error));
    } finally {
      if (revokeControllers.get(inviteId) === controller) {
        revokeControllers.delete(inviteId);
        if (!disposed) {
          setRevoking(inviteId, false);
        }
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
      <Dialog id={dialogId} onClose={resetDialog}>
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

          <h3 class="text-lg font-semibold">{m.invites_list_title()}</h3>
          <Switch
            fallback={
              <List>
                <For each={invites()}>
                  {(invite) => (
                    <InviteListItem
                      invite={invite}
                      revoking={revokingIds().has(invite.id)}
                      onRevoke={() => void onRevoke(invite.id)}
                    />
                  )}
                </For>
              </List>
            }
          >
            <Match when={loading()}>
              <LoadingSpinner />
            </Match>
            <Match when={invites().length === 0}>
              <p>{m.invites_none()}</p>
            </Match>
          </Switch>
          <FormError message={listError() ?? undefined} />

          <DialogActions>
            <DialogClose />
          </DialogActions>
        </DialogBox>
        <DialogBackdrop />
      </Dialog>
    </>
  );
};

type InviteListItemProps = {
  invite: Invite;
  revoking: boolean;
  onRevoke: () => void;
};

const MAX_TIMEOUT_DELAY = 2_147_483_647;

const InviteListItem: Component<InviteListItemProps> = (props) => {
  const [now, setNow] = createSignal(Date.now());

  createEffect(
    () => props.invite.validTo,
    (validTo) => {
      if (validTo === null) {
        return;
      }
      let timeout: number | undefined;
      let stopped = false;

      const schedule = () => {
        const delay = Math.min(Math.max(validTo - Date.now(), 0), MAX_TIMEOUT_DELAY);
        timeout = window.setTimeout(() => {
          if (stopped) {
            return;
          }
          const current = Date.now();
          if (current >= validTo) {
            setNow(current);
          } else {
            schedule();
          }
        }, delay);
      };

      schedule();
      return () => {
        stopped = true;
        if (timeout !== undefined) {
          window.clearTimeout(timeout);
        }
      };
    },
  );

  const status = () => getInviteStatus(props.invite, now());

  const usesLabel = () => {
    const maxUses = props.invite.maxUses;
    if (maxUses === null) {
      return m.invites_uses({ uses: props.invite.uses });
    }
    return m.invites_uses_limit({ uses: props.invite.uses, max: maxUses });
  };

  const statusLabel = () => {
    switch (status()) {
      case "active":
        return m.invites_active();
      case "revoked":
        return m.invites_revoked();
      case "expired":
        return m.invites_expired();
      case "exhausted":
        return m.invites_exhausted();
    }
  };

  return (
    <ListRow>
      <div class="flex flex-col gap-1">
        <span>{usesLabel()}</span>
        <Show when={props.invite.validTo}>
          {(validTo) => <span>{new Date(validTo()).toLocaleString(getLocale())}</span>}
        </Show>
        <span>{statusLabel()}</span>
      </div>
      <Show when={status() === "active"}>
        <Button
          color="warning"
          type="button"
          size="sm"
          isLoading={props.revoking}
          disabled={props.revoking}
          onClick={props.onRevoke}
        >
          {m.invites_revoke()}
        </Button>
      </Show>
    </ListRow>
  );
};
