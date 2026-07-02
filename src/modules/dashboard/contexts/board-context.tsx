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
import { app, BoardInstance } from "~/integrations/jazz/schema";
import { useBoardIdOrThrow } from "./board-id-context";

const createBoardContext = () => {
  const jazz = useJazzContext();

  const boardId = useBoardIdOrThrow();

  const query = createMemo(() => app.boards.where({ id: boardId() }));

  const [board, setBoard] = createSignal<BoardInstance>(async () => {
    const board = await jazz().one(query());

    if (!board) {
      throw new Error("Board is not defined");
    }

    return board;
  });

  createEffect(
    () => ({ db: jazz(), query: query() }),
    ({ db, query }) =>
      db.subscribeAll(query, (delta) => {
        const board = delta.all.at(0);
        if (board) {
          setBoard(board);
        }
      }),
  );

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
