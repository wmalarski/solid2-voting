import type { QueryBuilder } from "jazz-tools/client";
import { type Accessor, createEffect, createStore, reconcile } from "solid-js";
import { useJazzContext } from "./provider";

export const createSubscribeAllStore = <T extends { id: string }>(
  query: Accessor<QueryBuilder<T>>,
) => {
  const jazz = useJazzContext();

  const [collection, setCollection] = createStore<T[]>(() => jazz().all(query()), []);

  createEffect(
    () => ({ db: jazz(), query: query() }),
    ({ query, db }) => db.subscribe(query, (rows) => setCollection(reconcile(rows, "id"))),
  );

  return collection;
};
