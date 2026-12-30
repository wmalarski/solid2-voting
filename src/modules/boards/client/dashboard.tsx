import { createRouter, type RouteSectionProps } from "@solidjs/router";
import type { Component } from "solid-js";
import { JoinBoardScreen } from "~/modules/invites/client/join-board-screen";
import { BoardRoute } from "./board-route";
import { BoardsList } from "./boards-list";
import { BoardsProvider } from "./contexts/boards-context";

const BOARD_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

export const Dashboard: Component = () => {
  return <Router>{AppLayout}</Router>;
};
