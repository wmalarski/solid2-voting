import { createRouter, type RouteSectionProps } from "@solidjs/router";
import { BoardRoute } from "./modules/boards/client/board-route";
import { BOARD_ID_PATTERN } from "./modules/boards/contract";
import { BoardsList } from "./modules/boards/client/boards-list";
import { BoardsProvider } from "./modules/boards/client/contexts/boards-context";
import { JoinBoardScreen } from "./modules/invites/client/join-board-screen";
import { SessionProvider } from "./modules/session/client/session-context";

const Router = createRouter({
  routes: [
    { path: "/", component: BoardsList },
    {
      path: "/boards/:boardId",
      matchFilters: { boardId: BOARD_ID_PATTERN },
      component: BoardRoute,
    },
    {
      path: "/join/:boardId/:token",
      matchFilters: { boardId: BOARD_ID_PATTERN },
      component: JoinBoardScreen,
    },
    { path: "/*", component: BoardsList },
  ],
});

function AppLayout(props: RouteSectionProps) {
  return <BoardsProvider>{props.children}</BoardsProvider>;
}

export default function AppClient() {
  return (
    <SessionProvider>
      <Router>{AppLayout}</Router>
    </SessionProvider>
  );
}
