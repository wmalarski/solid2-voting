import { Component, createContext, createMemo, ParentProps, untrack, useContext } from "solid-js";
import { createSubscribeRequiredOneSignal } from "~/integrations/jazz/create-subscribe-one-signal";
import { app } from "~/integrations/jazz/schema";
import { useBoardContext } from "./board-context";

const createActiveTaskContext = () => {
  const board = useBoardContext();

  const query = createMemo(() => {
    const taskId = untrack(() => board().activeTaskId);

    if (!taskId) {
      throw new Error("Active task is not defined");
    }

    return app.tasks.where({ id: taskId }).include({ votesViaTask: true });
  });

  const activeTask = createSubscribeRequiredOneSignal(query);

  return activeTask;
};

const ActiveTaskContext = createContext<ReturnType<typeof createActiveTaskContext>>();

export const ActiveTaskProvider: Component<ParentProps> = (props) => {
  const value = createActiveTaskContext();

  return <ActiveTaskContext value={value}>{props.children}</ActiveTaskContext>;
};

export const useActiveTaskContext = () => {
  return useContext(ActiveTaskContext);
};
