import {
  BoardInstance,
  BoardSchema,
  PARTICIPANTS_FEED_TYPE,
  ParticipantsFeedSchema,
} from "~/integrations/jazz/schema";
import { useBoardIdOrThrow } from "./board-id-context";

import {
  Accessor,
  Component,
  createContext,
  createEffect,
  createMemo,
  createStore,
  ParentProps,
  reconcile,
  useContext,
} from "solid-js";
import { createCurrentDate } from "~/integrations/jazz/create-current-date";
import { createJazzResource } from "~/integrations/jazz/create-jazz-resource";
import { BoardModel, mapToBoardModel } from "./board-models";

const createParticipantsFeed = (board: Accessor<BoardInstance>) => {
  const date = createCurrentDate();

  return createMemo(async () => {
    const resolvedBoard = board();

    const group = resolvedBoard.$jazz.owner;

    const feed = await ParticipantsFeedSchema.getOrCreateUnique({
      owner: group,
      unique: {
        date: date(),
        origin: globalThis.location.origin,
        type: PARTICIPANTS_FEED_TYPE,
      },
      value: [],
    });

    if (!feed.$isLoaded) {
      throw new Error("feed is not loaded");
    }

    resolvedBoard.$jazz.set("participants", feed);

    return feed;
  });
};

const createBoardState = () => {
  const boardId = useBoardIdOrThrow();

  const [store, setStore] = createStore<BoardModel>({
    tasks: [],
    currentTaskId: null,
  });

  const [board] = createJazzResource(() => ({
    id: boardId(),
    key: `BOARD_ITEM_${boardId()}`,
    options: { resolve: false },
    schema: BoardSchema,
  }));

  createEffect(
    () => ({ boardId: boardId() }),
    ({ boardId }) => {
      BoardSchema.subscribe(boardId, {}, (value) => {
        setStore((store) => {
          const updatedStore = mapToBoardModel(value);
          console.log("[createBoardState]", { value, updatedStore });
          reconcile(store.tasks, "id")(updatedStore.tasks);
          store.currentTaskId = updatedStore.currentTaskId;
        });
      });
    },
  );

  const participants = createParticipantsFeed(board);

  return {
    board,
    store,
    participants,
  };
};

const BoardStateContext = createContext<ReturnType<typeof createBoardState>>();

export const BoardStateProvider: Component<ParentProps> = (props) => {
  const boardState = createBoardState();
  return <BoardStateContext value={boardState}>{props.children}</BoardStateContext>;
};

export const useBoardStateContext = () => {
  return useContext(BoardStateContext);
};
