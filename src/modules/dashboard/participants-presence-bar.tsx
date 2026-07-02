import { Component, createEffect, createMemo, createStore, For, reconcile } from "solid-js";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, ParticipantsInstance } from "~/integrations/jazz/schema";
import { useBoardContext } from "./contexts/board-context";

export const ParticipantsPresenceBar: Component = () => {
  const jazz = useJazzContext();
  const board = useBoardContext();

  const query = createMemo(() => app.participants.where({ boardId: board().id }));

  const [participants, setParticipants] = createStore<ParticipantsInstance[]>(
    () => jazz().all(query()),
    [],
  );

  createEffect(
    () => ({ db: jazz(), query: query() }),
    ({ query, db }) =>
      db.subscribeAll(query, (delta) => setParticipants(reconcile(delta.all, "id"))),
  );

  return (
    <>
      <For each={participants}>
        {(participant) => <pre>{JSON.stringify(participant, null, 2)}</pre>}
      </For>
    </>
  );
};
