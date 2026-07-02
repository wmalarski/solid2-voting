import { Component, createContext, ParentProps, useContext } from "solid-js";
import { createSubscribeAllStore } from "~/integrations/jazz/create-subscribe-all-store";
import { app } from "~/integrations/jazz/schema";
import { useActiveTaskContext } from "./active-task-context";

const createVotesContext = () => {
  const activeTask = useActiveTaskContext();

  const votes = createSubscribeAllStore(() => app.votes.where({ taskId: activeTask().id }));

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
