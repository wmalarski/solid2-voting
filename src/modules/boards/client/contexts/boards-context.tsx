import { type Component, createContext, type ParentProps, useContext } from "solid-js";
import { createBoardsStore } from "../stores/boards-store";

const createBoardsContext = () => {
  return createBoardsStore();
};

const BoardsContext = createContext<ReturnType<typeof createBoardsContext>>();

export const BoardsProvider: Component<ParentProps> = (props) => {
  const value = createBoardsContext();

  return <BoardsContext value={value}>{props.children}</BoardsContext>;
};

export const useBoardsContext = () => {
  return useContext(BoardsContext);
};
