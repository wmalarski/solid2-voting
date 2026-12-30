import { type Component, createContext, Errored, Loading, type ParentProps } from "solid-js";
import { ErrorFallback } from "~/modules/fallbacks/client/error-fallback";
import { LoadingFallback } from "~/modules/fallbacks/client/loading-fallback";
import { createBoardsStore } from "../stores/boards-store";

const createBoardsContext = () => {
  return createBoardsStore();
};

export const BoardsContext = createContext<ReturnType<typeof createBoardsContext>>();

export const BoardsProvider: Component<ParentProps> = (props) => {
  const value = createBoardsContext();

  return (
    <Errored fallback={ErrorFallback}>
      <Loading fallback={<LoadingFallback />}>
        <BoardsContext value={value}>{props.children}</BoardsContext>
      </Loading>
    </Errored>
  );
};
