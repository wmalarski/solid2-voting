import {
  Component,
  createContext,
  createEffect,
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

  const [board, setBoard] = createSignal<BoardInstance>(async () => {
    const result = await jazz.db.all(app.boards.where({ id: boardId() }));
    const board = result.at(0);

    if (!board) {
      throw new Error("Board is not defined");
    }

    return board;
  });

  createEffect(
    () => ({ db: jazz.db, boardId: boardId() }),
    ({ db, boardId }) => {
      return db.subscribeAll(app.boards.where({ id: boardId }), (delta) => {
        const board = delta.all.at(0);
        if (board) {
          setBoard(board);
        }
      });
    },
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
