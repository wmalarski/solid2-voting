import type { QueryBuilder } from "jazz-tools/client";
import { type Accessor, createEffect, createSignal } from "solid-js";
import { useJazzContext } from "./provider";

export const createSubscribeOneSignal = <T extends { id: string }>(
  query: Accessor<QueryBuilder<T>>,
) => {
  const jazz = useJazzContext();

  const [instance, setInstance] = createSignal<T | null>(() => jazz().one(query()));

  createEffect(
    () => ({ db: jazz(), query: query() }),
    ({ query: currentQuery, db }) =>
      db.subscribe(currentQuery, (rows) => setInstance(() => rows.at(0) ?? null)),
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
    ({ query: currentQuery, db }) =>
      db.subscribe(currentQuery, (rows) => {
        const result = rows.at(0);
        if (!result) {
          throw new Error("Resource is not defined");
        }
        setInstance(() => result);
      }),
  );

  return instance;
};
