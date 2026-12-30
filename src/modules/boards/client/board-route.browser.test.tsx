import { createRouter, memoryHistory, type RouteSectionProps } from "@solidjs/router";
import { http, HttpResponse } from "msw";
import { createMemo } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { m } from "~/paraglide/messages.js";
import { BoardsProvider } from "~/modules/boards/client/contexts/boards-context";
import {
  boardListHandler,
  boardSocketHandler,
  getBoardHandler,
} from "~/modules/boards/tests/handlers";
import { BOARD_ID, boardSnapshotMock } from "~/modules/boards/tests/mocks";
import { SessionContext } from "~/modules/session/client/session-context";
import { sessionMock } from "~/modules/session/tests/mocks";
import {
  captureScenario,
  expectAccessible,
  findButton,
  mountComponent,
} from "~/test/browser-support";
import { worker } from "~/test/msw";
import { BoardRoute } from "./board-route";

function renderBoardRoute() {
  const history = memoryHistory(`/boards/${BOARD_ID}`);
  function Layout(props: RouteSectionProps) {
    const userId = createMemo(() => sessionMock().userId, { name: "testSessionUserId" });
    return (
      <SessionContext value={userId}>
        <BoardsProvider>{props.children}</BoardsProvider>
      </SessionContext>
    );
  }
  const Router = createRouter({
    routes: [
      { path: "/", component: () => <p>Boards home</p> },
      { path: "/boards/:boardId", component: BoardRoute },
    ],
    history,
  });
  return { history, ...mountComponent(() => <Router>{Layout}</Router>) };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("BoardRoute", () => {
  it("shows loading, renders the board, and reflects websocket reconnects", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    let resolveBoard: (response: Response) => void = () => {};
    const boardResponse = new Promise<Response>((resolve) => {
      resolveBoard = resolve;
    });
    const connections: {
      send: (payload: unknown) => void;
      close: () => void;
    }[] = [];
    const initialSnapshot = boardSnapshotMock({ board: { title: "Sprint" } });
    worker.use(
      boardListHandler(),
      http.get(`/api/boards/${BOARD_ID}`, () => boardResponse),
      boardSocketHandler((connection) => {
        connections.push(connection);
      }),
    );

    await captureScenario("board-route", "loading and reconnect", async () => {
      const mounted = renderBoardRoute();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.querySelector("output")?.textContent).toContain("Loading...");
        });

        resolveBoard(HttpResponse.json(initialSnapshot));
        await vi.waitFor(() => {
          expect(mounted.container.querySelector("h1")?.textContent).toContain("Sprint");
          expect(connections).toHaveLength(1);
        });
        await vi.waitFor(() => {
          expect(mounted.container.textContent).not.toContain(m.connection_connecting());
        });

        connections[0]?.close();
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain(m.connection_reconnecting());
        });
        expect(mounted.container.querySelector("h1")?.textContent).toContain("Sprint");

        await vi.waitFor(
          () => {
            expect(connections).toHaveLength(2);
          },
          { timeout: 2000 },
        );
        await vi.waitFor(() => {
          expect(mounted.container.textContent).not.toContain(m.connection_reconnecting());
        });

        connections[1]?.send({
          type: "snapshot",
          snapshot: boardSnapshotMock({ version: 2, board: { title: "Sprint v2", version: 2 } }),
        });
        await vi.waitFor(() => {
          expect(mounted.container.querySelector("h1")?.textContent).toContain("Sprint v2");
        });
        await expectAccessible(mounted.container);
      } finally {
        mounted.dispose();
      }
    });
  });

  it("shows a load error and retries", async () => {
    let failing = true;
    let boardRequestCount = 0;
    worker.use(
      boardListHandler(),
      http.get(`/api/boards/${BOARD_ID}`, () => {
        boardRequestCount += 1;
        return failing
          ? HttpResponse.json(
              { error: { code: "internal_error", message: "Board unavailable" } },
              { status: 503 },
            )
          : HttpResponse.json(boardSnapshotMock({ board: { title: "Recovered board" } }));
      }),
      boardSocketHandler(),
    );

    await captureScenario("board-route", "load error and retry", async () => {
      const mounted = renderBoardRoute();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Board unavailable");
        });
        expect(findButton(mounted.container, m.common_retry())).toBeTruthy();
        expect(findButton(mounted.container, m.boards_back())).toBeTruthy();
        await expectAccessible(mounted.container);

        failing = false;
        findButton(mounted.container, m.common_retry()).click();
        await vi.waitFor(() => {
          expect(mounted.container.querySelector("h1")?.textContent).toContain("Recovered board");
        });
        expect(mounted.container.textContent).not.toContain("Board unavailable");
        expect(boardRequestCount).toBe(2);
      } finally {
        mounted.dispose();
      }
    });
  });

  it("shows the forbidden state and navigates back", async () => {
    worker.use(
      boardListHandler(),
      http.get(`/api/boards/${BOARD_ID}`, () =>
        HttpResponse.json(
          { error: { code: "forbidden", message: "You shall not pass" } },
          { status: 403 },
        ),
      ),
    );

    await captureScenario("board-route", "forbidden", async () => {
      const mounted = renderBoardRoute();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain(m.boards_forbidden());
        });
        expect(mounted.container.textContent).not.toContain("You shall not pass");
        await expectAccessible(mounted.container);

        findButton(mounted.container, m.boards_back()).click();
        await vi.waitFor(() => {
          expect(mounted.history.get()).toBe("/");
          expect(mounted.container.textContent).toContain("Boards home");
        });
      } finally {
        mounted.dispose();
      }
    });
  });

  it("shows the deleted state when the websocket reports board deletion", async () => {
    const connections: {
      send: (payload: unknown) => void;
      close: () => void;
    }[] = [];
    worker.use(
      boardListHandler(),
      getBoardHandler(boardSnapshotMock({ board: { title: "Doomed board" } })),
      boardSocketHandler((connection) => {
        connections.push(connection);
      }),
    );

    await captureScenario("board-route", "deleted", async () => {
      const mounted = renderBoardRoute();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.querySelector("h1")?.textContent).toContain("Doomed board");
          expect(connections).toHaveLength(1);
        });

        connections[0]?.send({ type: "board_deleted", boardId: BOARD_ID });
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain(m.boards_deleted());
        });
        expect(mounted.container.textContent).not.toContain("Doomed board");
        await expectAccessible(mounted.container);

        findButton(mounted.container, m.boards_back()).click();
        await vi.waitFor(() => {
          expect(mounted.history.get()).toBe("/");
          expect(mounted.container.textContent).toContain("Boards home");
        });
      } finally {
        mounted.dispose();
      }
    });
  });
});
