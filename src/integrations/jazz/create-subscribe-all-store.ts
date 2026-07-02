import { QueryBuilder } from "jazz-tools";
import { Accessor, createEffect, createStore, reconcile } from "solid-js";
import { useJazzContext } from "./provider";

export const createSubscribeAllStore = <T extends { id: string }>(
  query: Accessor<QueryBuilder<T>>,
) => {
  const jazz = useJazzContext();

  const [collection, setCollection] = createStore<T[]>(() => jazz().all(query()), []);

  createEffect(
    () => ({ db: jazz(), query: query() }),
    ({ query, db }) => db.subscribeAll(query, (delta) => setCollection(reconcile(delta.all, "id"))),
  );

  return collection;
};
