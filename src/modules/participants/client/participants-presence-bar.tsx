import { type Component, For } from "solid-js";
import { useParticipantsContext } from "./contexts/participants-context";

export const ParticipantsPresenceBar: Component = () => {
  const participants = useParticipantsContext();

  return (
    <>
      <For each={participants}>
        {(participant) => <pre>{JSON.stringify(participant, null, 2)}</pre>}
      </For>
    </>
  );
};
