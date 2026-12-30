import { type Component, createContext, type ParentProps, useContext } from "solid-js";
import { createSubscribeRequiredOneSignal } from "~/integrations/jazz/create-subscribe-one-signal";
import { app } from "~/integrations/jazz/app";
import { useBoardIdOrThrow } from "./board-id-context";

const createBoardContext = () => {
  const boardId = useBoardIdOrThrow();

  const board = createSubscribeRequiredOneSignal(() => app.boards.where({ id: boardId() }));

  return board;
};

const BoardContext = createContext<ReturnType<typeof createBoardContext>>();

export const BoardProvider: Component<ParentProps> = (props) => {
  const value = createBoardContext();

  return <BoardContext value={value}>{props.children}</BoardContext>;
};

export const useBoardContext = () => {
  return useContext(BoardContext);
};
