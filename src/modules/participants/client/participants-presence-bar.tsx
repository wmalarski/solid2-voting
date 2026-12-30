import { type Component, For, useContext } from "solid-js";
import { m } from "~/paraglide/messages.js";
import { Badge } from "~/ui/badge/badge";
import { ParticipantsContext } from "./contexts/participants-context";

export const ParticipantsPresenceBar: Component = () => {
  const participants = useContext(ParticipantsContext);

  return (
    <div class="flex flex-wrap gap-2 px-4" aria-live="polite">
      <For each={participants()}>
        {(participant) => (
          <Badge color={participant.online ? "success" : undefined}>
            {participant.name}{" "}
            <span class="text-xs opacity-70">
              {participant.online ? m.participants_online() : m.participants_offline()}
            </span>
          </Badge>
        )}
      </For>
    </div>
  );
};
