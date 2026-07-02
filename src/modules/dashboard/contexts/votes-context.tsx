import {
  Component,
  createContext,
  createEffect,
  createMemo,
  createStore,
  ParentProps,
  reconcile,
  useContext,
} from "solid-js";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, VoteInstance } from "~/integrations/jazz/schema";
import { useActiveTaskContext } from "./active-task-context";

const createVotesContext = () => {
  const jazz = useJazzContext();

  const activeTask = useActiveTaskContext();

  const query = createMemo(() => app.votes.where({ taskId: activeTask().id }));

  const [votes, setVotes] = createStore<VoteInstance[]>(() => jazz().all(query()), []);

  createEffect(
    () => ({ db: jazz(), query: query() }),
    ({ query, db }) => db.subscribeAll(query, (delta) => setVotes(reconcile(delta.all, "id"))),
  );

  return votes;
};

const VotesContext = createContext<ReturnType<typeof createVotesContext>>();

export const VotesProvider: Component<ParentProps> = (props) => {
  const value = createVotesContext();

  return <VotesContext value={value}>{props.children}</VotesContext>;
};

export const useVotesContext = () => {
  return useContext(VotesContext);
};
