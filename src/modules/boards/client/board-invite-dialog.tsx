import type { ComponentProps } from "@solidjs/web";
import { type Component, createSignal, createUniqueId, For, Show, Switch, Match } from "solid-js";
import { m } from "~/paraglide/messages.js";
import { getErrorMessage } from "~/integrations/api-client";
import { buildInviteJoinPath } from "~/modules/invites/client/invite-links";
import {
  createBoardInvite,
  fetchBoardInvites,
  revokeBoardInvite,
} from "~/modules/invites/client/invite-api";
import type { Invite } from "~/modules/invites/contract";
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

function getInviteStatus(invite: Invite): InviteStatus {
  if (invite.revokedAt !== null) {
    return "revoked";
  }
  if (invite.validTo !== null && invite.validTo <= Date.now()) {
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
  const [revokingId, setRevokingId] = createSignal<string | null>(null);
  const [createdUrl, setCreatedUrl] = createSignal<string | null>(null);
  const [copied, setCopied] = createSignal(false);

  const loadInvites = async () => {
    setLoading(true);
    setListError(null);
    try {
      const nextInvites = await fetchBoardInvites(props.boardId);
      setInvites(nextInvites);
    } catch (error) {
      setListError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const onTriggerClick = () => {
    setCreatedUrl(null);
    setCopied(false);
    setFormError(null);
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

    let maxUses: number | null = null;
    if (maxUsesRaw.length > 0) {
      const parsedMaxUses = Number(maxUsesRaw);
      if (!Number.isInteger(parsedMaxUses) || parsedMaxUses < 1 || parsedMaxUses > 100_000) {
        setFormError(m.invites_max_uses_invalid());
        return;
      }
      maxUses = parsedMaxUses;
    }

    let validTo: number | null = null;
    if (expiresRaw.length > 0) {
      const parsedExpiry = Date.parse(expiresRaw);
      if (!Number.isFinite(parsedExpiry) || parsedExpiry <= Date.now()) {
        setFormError(m.invites_expires_at_invalid());
        return;
      }
      validTo = parsedExpiry;
    }

    setSubmitting(true);
    try {
      const result = await createBoardInvite(props.boardId, { maxUses, validTo });
      const url = `${window.location.origin}${buildInviteJoinPath(props.boardId, result.secret)}`;
      setCreatedUrl(url);
      setCopied(false);
      setInvites((current) => [result.invite, ...current]);
      form.reset();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const onRevoke = async (inviteId: string) => {
    if (revokingId() !== null) {
      return;
    }
    setRevokingId(inviteId);
    setListError(null);
    try {
      const revoked = await revokeBoardInvite(props.boardId, inviteId);
      setInvites((current) =>
        current.map((invite) => (invite.id === revoked.id ? revoked : invite)),
      );
    } catch (error) {
      setListError(getErrorMessage(error));
    } finally {
      setRevokingId(null);
    }
  };

  const onCopy = async () => {
    const url = createdUrl();
    if (!url) {
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
  };

  return (
    <>
      <DialogTrigger color="secondary" for={dialogId} onClick={onTriggerClick}>
        <LinkIcon class="size-4" />
        {m.invites_manage()}
      </DialogTrigger>
      <Dialog id={dialogId}>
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
              </div>
            )}
          </Show>

          <FormError message={formError() ?? undefined} />
          <form id={formId} onSubmit={onSubmit}>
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

          <h4 class="text-lg font-semibold">{m.invites_list_title()}</h4>
          <Switch>
            <Match when={loading()}>
              <LoadingSpinner />
            </Match>
            <Match when={invites().length === 0}>
              <p>{m.invites_none()}</p>
            </Match>
            <Match when={true}>
              <List>
                <For each={invites()}>
                  {(invite) => (
                    <InviteListItem
                      invite={invite}
                      revoking={revokingId() === invite.id}
                      onRevoke={() => void onRevoke(invite.id)}
                    />
                  )}
                </For>
              </List>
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

const InviteListItem: Component<InviteListItemProps> = (props) => {
  const status = () => getInviteStatus(props.invite);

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
          {(validTo) => <span>{new Date(validTo()).toLocaleString()}</span>}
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
