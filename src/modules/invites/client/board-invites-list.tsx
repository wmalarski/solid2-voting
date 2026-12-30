import {
  type Component,
  createEffect,
  createMemo,
  createSignal,
  Errored,
  For,
  Loading,
  onCleanup,
  Show,
} from "solid-js";
import { getErrorMessage } from "~/integrations/api-client";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { Alert, AlertIcon } from "~/ui/alert/alert";
import { Button } from "~/ui/button/button";
import { List, ListRow } from "~/ui/list/list";
import { LoadingSpinner } from "~/ui/loading/loading";
import type { Invite } from "../contract";
import { fetchBoardInvites } from "./invite-api";

type InviteStatus = "active" | "expired" | "exhausted";

type BoardInvitesListProps = {
  boardId: string;
  createdInvites?: readonly Invite[];
};

const MAX_TIMEOUT_DELAY = 2_147_483_647;

function getInviteStatus(invite: Invite, now: number): InviteStatus {
  if (invite.validTo !== null && invite.validTo <= now) {
    return "expired";
  }
  if (invite.maxUses !== null && invite.uses >= invite.maxUses) {
    return "exhausted";
  }
  return "active";
}

export const BoardInvitesList: Component<BoardInvitesListProps> = (props) => {
  const loadedInvites = createMemo(
    async () => {
      const boardId = props.boardId;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      return fetchBoardInvites(boardId, controller.signal);
    },
    { name: "boardInvites" },
  );

  const invites = createMemo(
    () => {
      const serverInvites = loadedInvites();
      const created = props.createdInvites ?? [];
      const serverIds = new Set(serverInvites.map((invite) => invite.id));
      const pendingCreated = created.filter((invite) => !serverIds.has(invite.id));
      return [...pendingCreated, ...serverInvites];
    },
    { name: "mergedBoardInvites" },
  );

  return (
    <Errored
      fallback={(error, reset) => (
        <div class="flex flex-col gap-2">
          <h3 class="text-lg font-semibold">{m.invites_list_title()}</h3>
          <Alert color="error">
            <AlertIcon variant="error" />
            <span>{getErrorMessage(error())}</span>
            <Button type="button" size="sm" onClick={reset}>
              {m.common_retry()}
            </Button>
          </Alert>
        </div>
      )}
    >
      <Loading
        on={props.boardId}
        fallback={
          <div class="flex flex-col gap-2">
            <h3 class="text-lg font-semibold">{m.invites_list_title()}</h3>
            <LoadingSpinner />
          </div>
        }
      >
        <h3 class="text-lg font-semibold">{m.invites_list_title()}</h3>
        <Show when={invites().length > 0} fallback={<p>{m.invites_none()}</p>}>
          <List>
            <For each={invites()}>{(invite) => <InviteListItem invite={invite} />}</For>
          </List>
        </Show>
      </Loading>
    </Errored>
  );
};

type InviteListItemProps = {
  invite: Invite;
};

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
    </ListRow>
  );
};
