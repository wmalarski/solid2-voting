import { type Component, For, useContext } from "solid-js";
import { m } from "~/paraglide/messages.js";
import { ParticipantsContext } from "./contexts/participants-context";

export const ParticipantsPresenceBar: Component = () => {
  const participants = useContext(ParticipantsContext);

  return (
    <div class="flex flex-wrap gap-2 px-4" aria-live="polite">
      <For each={participants()}>
        {(participant) => (
          <span class={["badge", { "badge-success": participant.online }]}>
            {participant.name}{" "}
            <span class="text-xs opacity-70">
              {participant.online ? m.participants_online() : m.participants_offline()}
            </span>
          </span>
        )}
      </For>
    </div>
  );
};
