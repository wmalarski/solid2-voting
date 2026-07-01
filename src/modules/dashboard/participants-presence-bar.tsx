import { Component, createEffect, createStore, For, reconcile } from "solid-js";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, ParticipantsInstance } from "~/integrations/jazz/schema";
import { useBoardContext } from "./contexts/board-context";

export const ParticipantsPresenceBar: Component = () => {
  const jazz = useJazzContext();
  const board = useBoardContext();

  const [participants, setParticipants] = createStore<{ list: ParticipantsInstance[] }>({
    list: [],
  });

  createEffect(
    () => ({ db: jazz(), board: board() }),
    ({ board, db }) => {
      return db.subscribeAll(app.participants.where({ boardId: board.id }), (delta) => {
        setParticipants((current) => {
          console.log("[ParticipantsPresenceBar]", JSON.stringify(delta, null, 2));
          return reconcile(delta.all, "id")(current.list);
        });
      });
    },
  );

  return (
    <>
      <For each={participants.list}>
        {(participant) => <pre>{JSON.stringify(participant, null, 2)}</pre>}
      </For>
    </>
  );
};
