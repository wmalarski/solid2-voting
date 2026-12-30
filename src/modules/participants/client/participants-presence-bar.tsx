import { type Component, For } from "solid-js";
import { m } from "~/paraglide/messages.js";
import { useParticipantsContext } from "./contexts/participants-context";

export const ParticipantsPresenceBar: Component = () => {
  const participants = useParticipantsContext();

  return (
    <div class="flex flex-wrap gap-2 px-4">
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
