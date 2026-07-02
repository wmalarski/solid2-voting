import {
  Component,
  createContext,
  createEffect,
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

  const [activeTask, setActiveTask] = createSignal<TaskInstance>(async () => {
    const taskId = board().activeTaskId;

    if (!taskId) {
      throw new Error("Task is not defined");
    }

    const result = await jazz().one(app.tasks.where({ id: taskId }));

    if (!result) {
      throw new Error("Task is not defined");
    }

    return result;
  });

  createEffect(
    () => ({ board: board(), db: jazz() }),
    ({ board, db }) => {
      if (!board.activeTaskId) {
        return;
      }

      return db.subscribeAll(app.tasks.where({ id: board.activeTaskId }), (delta) => {
        const task = delta.all.at(0);
        if (task) {
          setActiveTask(task);
        }
      });
    },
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
