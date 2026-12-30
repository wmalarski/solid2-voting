import {
  type Accessor,
  type Component,
  createContext,
  type ParentProps,
  Show,
  useContext,
} from "solid-js";
import { m } from "~/paraglide/messages.js";
import { Alert, AlertIcon } from "~/ui/alert/alert";
import { BoardStoreContext } from "~/modules/boards/client/contexts/board-context";
import type { Task } from "../../contract";

export const ActiveTaskContext = createContext<Accessor<Task>>();

export const ActiveTaskProvider: Component<ParentProps> = (props) => {
  const store = useContext(BoardStoreContext);

  return (
    <Show
      when={store.activeTask()}
      fallback={
        <Alert color="error" class="mx-4">
          <AlertIcon variant="error" />
          <span>{m.tasks_active_missing()}</span>
        </Alert>
      }
    >
      {(task) => <ActiveTaskContext value={task}>{props.children}</ActiveTaskContext>}
    </Show>
  );
};
