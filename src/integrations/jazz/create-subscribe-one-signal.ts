import { QueryBuilder } from "jazz-tools";
import { Accessor, createEffect, createSignal } from "solid-js";
import { useJazzContext } from "./provider";

export const createSubscribeOneSignal = <T extends { id: string }>(
  query: Accessor<QueryBuilder<T>>,
) => {
  const jazz = useJazzContext();

  const [instance, setInstance] = createSignal<T | null>(() => jazz().one(query()));

  createEffect(
    () => ({ db: jazz(), query: query() }),
    ({ query, db }) =>
      db.subscribeAll(query, (delta) => setInstance(() => delta.all.at(0) ?? null)),
  );

  return instance;
};

export const createSubscribeRequiredOneSignal = <T extends { id: string }>(
  query: Accessor<QueryBuilder<T>>,
) => {
  const jazz = useJazzContext();

  const [instance, setInstance] = createSignal<T>(async () => {
    const result = await jazz().one(query());
    if (!result) {
      throw new Error("Resource is not defined");
    }
    return result;
  });

  createEffect(
    () => ({ db: jazz(), query: query() }),
    ({ query, db }) =>
      db.subscribeAll(query, (delta) => {
        const result = delta.all.at(0);
        if (!result) {
          throw new Error("Resource is not defined");
        }
        setInstance(() => result);
      }),
  );

  return instance;
};
