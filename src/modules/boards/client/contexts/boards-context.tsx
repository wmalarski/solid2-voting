import { type Component, createContext, type ParentProps } from "solid-js";
import { createBoardsStore } from "../stores/boards-store";

const createBoardsContext = () => {
  return createBoardsStore();
};

export const BoardsContext = createContext<ReturnType<typeof createBoardsContext>>();

export const BoardsProvider: Component<ParentProps> = (props) => {
  const value = createBoardsContext();

  return <BoardsContext value={value}>{props.children}</BoardsContext>;
};
