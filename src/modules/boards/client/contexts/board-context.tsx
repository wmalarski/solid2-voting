import { useNavigate } from "@solidjs/router";
import {
  type Component,
  createContext,
  createMemo,
  Match,
  type ParentProps,
  Switch,
  useContext,
} from "solid-js";
import { m } from "~/paraglide/messages.js";
import { Button } from "~/ui/button/button";
import { Alert, AlertIcon } from "~/ui/alert/alert";
import { LoadingFallback } from "~/modules/fallbacks/client/loading-fallback";
import { createBoardStore } from "../stores/board-store";
import { useBoardsContext } from "./boards-context";
import type { Board } from "../../contract";

const createBoardContext = (boardId: () => string, onDeleted: (boardId: string) => void) => {
  const store = createBoardStore(boardId, onDeleted);
  const board = createMemo<Board>(
    () => {
      const current = store.state.board;
      if (!current) {
        throw new Error("Board is not defined");
      }
      return current;
    },
    { name: "board" },
  );

  return { store, board };
};

const BoardStoreContext = createContext<ReturnType<typeof createBoardContext>["store"]>();
const BoardContext = createContext<ReturnType<typeof createBoardContext>["board"]>();

type BoardProviderProps = ParentProps<{
  boardId: string;
}>;

export const BoardProvider: Component<BoardProviderProps> = (props) => {
  const boards = useBoardsContext();
  const value = createBoardContext(
    () => props.boardId,
    (deletedBoardId) => {
      boards.removeBoard(deletedBoardId);
    },
  );

  return (
    <BoardStoreContext value={value.store}>
      <Switch>
        <Match when={value.store.state.status === "error"}>
          <BoardLoadError />
        </Match>
        <Match when={value.store.state.status === "deleted"}>
          <BoardDeleted />
        </Match>
        <Match when={value.store.state.board}>
          <BoardContext value={value.board}>{props.children}</BoardContext>
        </Match>
        <Match when={true}>
          <LoadingFallback />
        </Match>
      </Switch>
    </BoardStoreContext>
  );
};

const BoardLoadError: Component = () => {
  const navigate = useNavigate();
  const store = useBoardStore();

  const message = () => {
    const code = store.state.errorCode;
    if (code === "forbidden") {
      return m.boards_forbidden();
    }
    if (code === "not_found") {
      return m.boards_not_found();
    }
    return store.state.error ?? m.boards_load_failed();
  };

  return (
    <div class="flex w-full flex-col items-center gap-4 pt-10">
      <Alert color="error" class="max-w-md">
        <AlertIcon variant="error" />
        <span>{message()}</span>
      </Alert>
      <div class="flex gap-2">
        <Button type="button" onClick={() => navigate("/")}>
          {m.boards_back()}
        </Button>
        <Button type="button" color="primary" onClick={() => store.reload()}>
          {m.common_retry()}
        </Button>
      </div>
    </div>
  );
};

const BoardDeleted: Component = () => {
  const navigate = useNavigate();

  return (
    <div class="flex w-full flex-col items-center gap-4 pt-10">
      <Alert color="warning" class="max-w-md">
        <AlertIcon variant="warning" />
        <span>{m.boards_deleted()}</span>
      </Alert>
      <Button type="button" color="primary" onClick={() => navigate("/")}>
        {m.boards_back()}
      </Button>
    </div>
  );
};

export const useBoardStore = () => {
  return useContext(BoardStoreContext);
};

export const useBoardContext = () => {
  return useContext(BoardContext);
};
