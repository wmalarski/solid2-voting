import { Component, For } from "solid-js";
import { createSubscribeAllStore } from "~/integrations/jazz/create-subscribe-all-store";
import { app } from "~/integrations/jazz/schema";
import { useBoardContext } from "./contexts/board-context";

export const ParticipantsPresenceBar: Component = () => {
  const board = useBoardContext();

  const participants = createSubscribeAllStore(() =>
    app.participants.where({ boardId: board().id }),
  );

  return (
    <>
      <For each={participants}>
        {(participant) => <pre>{JSON.stringify(participant, null, 2)}</pre>}
      </For>
    </>
  );
};
