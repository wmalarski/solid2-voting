import {
  Component,
  createContext,
  createEffect,
  createMemo,
  createSignal,
  ParentProps,
  useContext,
} from "solid-js";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, TaskInstance } from "~/integrations/jazz/schema";
import { useBoardContext } from "./board-context";

const createActiveTaskContext = () => {
  const jazz = useJazzContext();

  const board = useBoardContext();

  const query = createMemo(() => {
    const taskId = board().activeTaskId;

    if (!taskId) {
      throw new Error("Active task is not defined");
    }

    return app.tasks.where({ id: taskId });
  });

  const [activeTask, setActiveTask] = createSignal<TaskInstance>(async () => {
    const result = await jazz().one(query());

    if (!result) {
      throw new Error("Task is not defined");
    }

    return result;
  });

  createEffect(
    () => ({ query: query(), db: jazz() }),
    ({ query, db }) =>
      db.subscribeAll(query, (delta) => {
        const task = delta.all.at(0);

        if (!task) {
          throw new Error("Task is not defined");
        }

        setActiveTask(task);
      }),
  );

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
