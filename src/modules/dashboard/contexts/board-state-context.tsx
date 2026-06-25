import { BoardSchema } from "~/integrations/jazz/schema";
import { useBoardIdOrThrow } from "./board-id-context";

import { createStore, reconcile } from "solid-js";
import { createEffect } from "solid-js/types/server/signals.js";
import { createJazzResource } from "~/integrations/jazz/create-jazz-resource";
import { BoardModel, mapToBoardModel } from "./board-models";

// export const createCursorsFeed = (board: Accessor<BoardInstance>) => {
//   const date = createCurrentDate();

//   const [cursors] = createResource(board, async (resolvedBoard) => {
//     const group = resolvedBoard.$jazz.owner;

//     const feed = await CursorFeedSchema.getOrCreateUnique({
//       owner: group,
//       unique: {
//         date: date(),
//         origin: globalThis.location.origin,
//         type: CURSOR_FEED_TYPE,
//       },
//       value: [],
//     });

//     if (!feed.$isLoaded) {
//       throw new Error("feed is not loaded");
//     }

//     resolvedBoard.$jazz.set("cursors", feed);

//     return feed;
//   });

//   return cursors;
// };

const createBoardState = () => {
  const boardId = useBoardIdOrThrow();

  const [store, setStore] = createStore<BoardModel>({
    tasks: [],
    currentTaskId: null,
  });

  const [board] = createJazzResource(() => ({
    id: boardId(),
    key: `BOARD_ITEM_${boardId()}`,
    // options: { resolve: false },
    schema: BoardSchema,
  }));

  createEffect(
    () => ({ boardId: boardId() }),
    ({ boardId }) => {
      BoardSchema.subscribe(boardId, {}, (value) => {
        setStore(reconcile(mapToBoardModel(value), ""));
      });
    },
  );
};
