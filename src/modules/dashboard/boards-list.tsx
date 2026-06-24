import { For, Loading, type Component } from "solid-js";
import { createJazzResourceSubscription } from "~/integrations/jazz/create-jazz-resource-subscription";
import { useJazzAccount } from "~/integrations/jazz/provider";
import { BoardSchema, BoardsListSchema } from "~/integrations/jazz/schema";

import { List, ListRow } from "~/ui/list/list";

export const BoardsList: Component = () => {
  const account = useJazzAccount();

  const boards = createJazzResourceSubscription(() => {
    const boardsId = account().root.boards.$jazz.id;
    return {
      id: boardsId,
      key: `BOARDS_LIST_${boardsId}`,
      // options: { resolve: false },
      schema: BoardsListSchema,
    };
  });

  return (
    <Loading>
      <List>
        <For each={boards()}>{(board) => <BoardsListItem boardId={board.$jazz.id} />}</For>
      </List>
    </Loading>
  );
};

type BoardsListItemProps = {
  boardId: string;
};

const BoardsListItem: Component<BoardsListItemProps> = (props) => {
  const board = createJazzResourceSubscription(() => ({
    id: props.boardId,
    key: `BOARD_ITEM_${props.boardId}`,
    // options: { resolve: false },
    schema: BoardSchema,
  }));

  return <ListRow>{board()?.title}</ListRow>;
};
