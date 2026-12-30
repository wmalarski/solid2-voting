import {
  type Component,
  createContext,
  createMemo,
  createSignal,
  type ParentProps,
  useContext,
} from "solid-js";

const createBoardIdContext = () => {
  const [boardId, setBoardId] = createSignal<string | null>(null);

  const setBoard = (nextBoardId: string | null) => {
    setBoardId(nextBoardId);
  };

  return [boardId, { setBoard }] as const;
};

const BoardIdContext = createContext<ReturnType<typeof createBoardIdContext>>();

export const BoardIdProvider: Component<ParentProps> = (props) => {
  const value = createBoardIdContext();

  return <BoardIdContext value={value}>{props.children}</BoardIdContext>;
};

export const useBoardIdContext = () => {
  return useContext(BoardIdContext);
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
