import {
  Component,
  createContext,
  createMemo,
  createSignal,
  ParentProps,
  useContext,
} from "solid-js";

const createBoardIdContext = () => {
  const [boardId, setBoardId] = createSignal<string | null>(null);

  const setBoard = (boardId: string | null) => {
    setBoardId(boardId);
  };

  return [boardId, { setBoard }] as const;
};

const BoardIdContext = createContext<ReturnType<typeof createBoardIdContext> | null>(null);

export const BoardIdProvider: Component<ParentProps> = (props) => {
  const value = createBoardIdContext();

  return <BoardIdContext value={value}>{props.children}</BoardIdContext>;
};

export const useBoardIdContext = () => {
  const context = useContext(BoardIdContext);

  if (!context) {
    throw new Error("BoardIdProvider is not defined");
  }

  return context;
};

export const useBoardIdOrThrow = () => {
  const [boardId] = useBoardIdContext();

  return createMemo(() => {
    const resolvedBoardId = boardId();

    if (!resolvedBoardId) {
      throw new Error("BoardId is not defined");
    }

    return resolvedBoardId;
  });
};
