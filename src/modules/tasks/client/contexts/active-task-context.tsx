import { type Component, createContext, createMemo, type ParentProps, useContext } from "solid-js";
import { useBoardStore } from "~/modules/boards/client/contexts/board-context";
import type { Task } from "../../contract";

const createActiveTaskContext = () => {
  const store = useBoardStore();

  return createMemo<Task>(
    () => {
      const task = store.activeTask();
      if (!task) {
        throw new Error("Active task is not defined");
      }
      return task;
    },
    { name: "activeTask" },
  );
};

const ActiveTaskContext = createContext<ReturnType<typeof createActiveTaskContext>>();

export const ActiveTaskProvider: Component<ParentProps> = (props) => {
  const value = createActiveTaskContext();

  return <ActiveTaskContext value={value}>{props.children}</ActiveTaskContext>;
};

export const useActiveTaskContext = () => {
  return useContext(ActiveTaskContext);
};
