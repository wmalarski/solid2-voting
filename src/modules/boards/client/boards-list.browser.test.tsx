import { createRouter, memoryHistory, type RouteSectionProps } from "@solidjs/router";
import { http, HttpResponse } from "msw";
import { createMemo, useContext } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { BoardsList } from "./boards-list";
import { BoardsContext, BoardsProvider } from "./contexts/boards-context";
import type { BoardSummary } from "../contract";
import { SessionContext } from "~/modules/session/client/session-context";
import {
  BOARD_ID,
  boardMock,
  boardSnapshotMock,
  boardSummaryMock,
} from "~/modules/boards/tests/mocks";
import { createBoardHandler, renameBoardHandler } from "~/modules/boards/tests/handlers";
import { directoryBoardsMock } from "~/modules/directory/tests/mocks";
import { sessionMock } from "~/modules/session/tests/mocks";
import {
  captureScenario,
  expectAccessible,
  expectInvalidField,
  expectUniqueIdsAndLabelAssociations,
  findButton,
  getOpenDialog,
  mountComponent,
  queryRequired,
} from "~/test/browser-support";
import { worker } from "~/test/msw";

const OTHER_BOARD_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_USER_ID = "44444444-4444-4444-8444-444444444444";
const RESPONSE_DELAY_MS = 200;

function delayResponse(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, RESPONSE_DELAY_MS));
}

function delayedBoardListHandler(boards: BoardSummary[] = []) {
  return http.get("/api/boards", async () => {
    await delayResponse();
    return HttpResponse.json(directoryBoardsMock(boards));
  });
}

function RefreshBoardsButton() {
  const boards = useContext(BoardsContext);

  return (
    <button type="button" onClick={() => void boards.refresh()}>
      Refresh boards
    </button>
  );
}

function renderBoardsList(options: { refreshButton?: boolean } = {}) {
  const history = memoryHistory("/");
  function Layout(props: RouteSectionProps) {
    const userId = createMemo(() => sessionMock().userId, { name: "testSessionUserId" });
    return (
      <SessionContext value={userId}>
        <BoardsProvider>
          {options.refreshButton ? <RefreshBoardsButton /> : null}
          {props.children}
        </BoardsProvider>
      </SessionContext>
    );
  }
  const Router = createRouter({
    routes: [
      { path: "/", component: BoardsList },
      { path: "/boards/:boardId", component: () => <p>Board route</p> },
      { path: "/join/:boardId/:token", component: () => <p>Join route</p> },
    ],
    history,
  });
  return { history, ...mountComponent(() => <Router>{Layout}</Router>) };
}

function boardError(message: string): Response {
  return HttpResponse.json({ error: { code: "internal_error", message } }, { status: 503 });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("BoardsList", () => {
  it("shows loading and empty states", async () => {
    let resolveBoards: (response: Response) => void = () => {};
    const boardsResponse = new Promise<Response>((resolve) => {
      resolveBoards = resolve;
    });
    worker.use(http.get("/api/boards", () => boardsResponse));

    await captureScenario("boards-list", "loading and empty", async () => {
      const mounted = renderBoardsList();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.querySelector("h1")?.textContent).toBe("Your boards");
        });
        expect(mounted.container.querySelector("output")?.textContent).toContain("Loading...");
        expect(mounted.container.textContent).not.toContain("No boards yet.");
        await delayResponse();

        resolveBoards(HttpResponse.json(directoryBoardsMock()));
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("No boards yet.");
        });
        expect(mounted.container.querySelector("output")).toBeNull();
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
      http.get("/api/boards", async () => {
        boardRequestCount += 1;
        await delayResponse();
        return failing
          ? boardError("Server unavailable")
          : HttpResponse.json(directoryBoardsMock([boardSummaryMock({ title: "After retry" })]));
      }),
    );

    await captureScenario("boards-list", "error and retry", async () => {
      const mounted = renderBoardsList();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Server unavailable");
        });
        const alert = queryRequired(mounted.container, '[role="alert"]');
        expect(alert.textContent).toContain("Server unavailable");
        expect(findButton(alert, "Retry")).toBeTruthy();
        await expectAccessible(mounted.container);

        failing = false;
        findButton(alert, "Retry").click();
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("After retry");
        });
        expect(mounted.container.textContent).not.toContain("Server unavailable");
        expect(boardRequestCount).toBe(2);
      } finally {
        mounted.dispose();
      }
    });
  });

  it("preserves existing boards while refreshing and recovers after refresh fails", async () => {
    let boardRequestCount = 0;
    let resolveRefresh: (response: Response) => void = () => {};
    const refreshResponse = new Promise<Response>((resolve) => {
      resolveRefresh = resolve;
    });
    const initialBoard = boardSummaryMock({ title: "Existing board" });
    const addedBoard = boardSummaryMock({
      id: OTHER_BOARD_ID,
      title: "Added board",
      ownerId: OTHER_USER_ID,
      createdAt: 2,
    });
    worker.use(
      http.get("/api/boards", async () => {
        boardRequestCount += 1;
        if (boardRequestCount === 1) {
          await delayResponse();
          return HttpResponse.json(directoryBoardsMock([initialBoard]));
        }
        if (boardRequestCount === 2) {
          return refreshResponse;
        }
        await delayResponse();
        return HttpResponse.json(directoryBoardsMock([initialBoard, addedBoard]));
      }),
    );

    await captureScenario("boards-list", "refresh and failure recovery", async () => {
      const mounted = renderBoardsList({ refreshButton: true });
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Existing board");
        });

        findButton(mounted.container, "Refresh boards").click();
        await vi.waitFor(() => {
          expect(boardRequestCount).toBe(2);
        });
        expect(mounted.container.textContent).toContain("Existing board");
        expect(mounted.container.querySelector("output")).toBeNull();
        expect(mounted.container.textContent).not.toContain("No boards yet.");

        resolveRefresh(boardError("Refresh failed"));
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Refresh failed");
        });
        const alert = queryRequired(mounted.container, '[role="alert"]');
        expect(alert.textContent).toContain("Refresh failed");
        expect(mounted.container.querySelector("output")).toBeNull();
        await expectAccessible(mounted.container);

        findButton(alert, "Retry").click();
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Added board");
        });
        expect(mounted.container.textContent).toContain("Existing board");
        expect(mounted.container.textContent).not.toContain("Refresh failed");
        expect(boardRequestCount).toBe(3);
      } finally {
        mounted.dispose();
      }
    });
  });

  it("renders boards with owner-only actions and unique labeled controls", async () => {
    const ownedBoard = boardSummaryMock({ title: "Sprint" });
    const otherBoard = boardSummaryMock({
      id: OTHER_BOARD_ID,
      title: "Community",
      ownerId: OTHER_USER_ID,
      createdAt: 2,
    });
    worker.use(delayedBoardListHandler([ownedBoard, otherBoard]));

    await captureScenario("boards-list", "owner actions and ids", async () => {
      const mounted = renderBoardsList();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Sprint");
          expect(mounted.container.textContent).toContain("Community");
        });
        const links = [...mounted.container.querySelectorAll<HTMLAnchorElement>("a")];
        expect(links.map((link) => link.getAttribute("href"))).toEqual([
          `/boards/${BOARD_ID}`,
          `/boards/${OTHER_BOARD_ID}`,
        ]);
        expect(
          mounted.container.querySelectorAll('button[aria-label="Delete board"]'),
        ).toHaveLength(1);
        expect(
          [...mounted.container.querySelectorAll("button")].filter(
            (button) => button.textContent?.trim() === "Update board",
          ),
        ).toHaveLength(1);

        expectUniqueIdsAndLabelAssociations(mounted.container);
        await expectAccessible(mounted.container);

        findButton(mounted.container, "Create board").click();
        const dialog = getOpenDialog(mounted.container);
        expect(dialog.textContent).toContain("Create new voting board");
        expectUniqueIdsAndLabelAssociations(mounted.container);
        await expectAccessible(mounted.container);
      } finally {
        mounted.dispose();
      }
    });
  });

  it("validates and submits the create board dialog", async () => {
    const createdSnapshot = boardSnapshotMock({ board: { title: "Sprint" } });
    let createBody: unknown;
    worker.use(
      delayedBoardListHandler(),
      createBoardHandler({ boardId: BOARD_ID, snapshot: createdSnapshot }, (input) => {
        createBody = input;
      }),
    );

    await captureScenario("boards-list", "create dialog", async () => {
      const mounted = renderBoardsList();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("No boards yet.");
        });
        findButton(mounted.container, "Create board").click();
        const dialog = getOpenDialog(mounted.container);
        const title = queryRequired<HTMLInputElement>(dialog, 'input[name="title"]');
        const username = queryRequired<HTMLInputElement>(dialog, 'input[name="username"]');
        const tasks = queryRequired<HTMLTextAreaElement>(dialog, 'textarea[name="tasks"]');

        title.value = "   ";
        username.value = "   ";
        tasks.value = " \n ";
        findButton(dialog, "Save").click();

        await vi.waitFor(() => {
          expect(dialog.textContent).toContain("This field is required.");
        });
        expectInvalidField(dialog, title, "This field is required.");
        expectInvalidField(dialog, username, "This field is required.");
        expectInvalidField(dialog, tasks, "Enter at least one task.");
        await expectAccessible(mounted.container);

        title.value = " Sprint ";
        username.value = " Ada ";
        tasks.value = "One\nTwo";
        findButton(dialog, "Save").click();

        await vi.waitFor(() => {
          expect(mounted.history.get()).toBe(`/boards/${BOARD_ID}`);
        });
        expect(createBody).toEqual({
          title: "Sprint",
          username: "Ada",
          tasks: ["One", "Two"],
        });
      } finally {
        mounted.dispose();
      }
    });
  });

  it("validates and submits the update board dialog", async () => {
    const initialBoard = boardMock({ title: "Old title" });
    const updatedBoard = boardMock({ title: "New title", version: 2 });
    let renameBody: unknown;
    worker.use(
      delayedBoardListHandler([boardSummaryMock({ title: initialBoard.title })]),
      renameBoardHandler(boardSnapshotMock({ board: updatedBoard }), (input) => {
        renameBody = input;
      }),
    );

    await captureScenario("boards-list", "update dialog", async () => {
      const mounted = renderBoardsList();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Old title");
        });
        findButton(mounted.container, "Update").click();
        const dialog = getOpenDialog(mounted.container);
        const title = queryRequired<HTMLInputElement>(dialog, 'input[name="title"]');
        expect(title.value).toBe("Old title");

        title.value = "   ";
        findButton(dialog, "Save").click();

        await vi.waitFor(() => {
          expect(dialog.textContent).toContain("This field is required.");
        });
        expectInvalidField(dialog, title, "This field is required.");
        expectUniqueIdsAndLabelAssociations(mounted.container);
        await expectAccessible(mounted.container);

        title.value = "New title";
        findButton(dialog, "Save").click();

        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("New title");
        });
        expect(dialog.open).toBe(false);
        expect(renameBody).toEqual({ title: "New title" });
      } finally {
        mounted.dispose();
      }
    });
  });

  it("validates and submits the join board dialog", async () => {
    worker.use(delayedBoardListHandler());

    await captureScenario("boards-list", "join dialog", async () => {
      const mounted = renderBoardsList();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("No boards yet.");
        });
        findButton(mounted.container, "Join board").click();
        const dialog = getOpenDialog(mounted.container);
        const code = queryRequired<HTMLInputElement>(dialog, 'input[name="code"]');

        code.value = "not an invite";
        findButton(dialog, "Join board").click();
        await vi.waitFor(() => {
          expect(dialog.textContent).toContain("Invalid invite code or link");
        });
        expectInvalidField(dialog, code, "Invalid invite code or link");
        expectUniqueIdsAndLabelAssociations(mounted.container);
        await expectAccessible(mounted.container);

        code.value = `https://example.com/join/${BOARD_ID}/secret-123`;
        findButton(dialog, "Join board").click();

        await vi.waitFor(() => {
          expect(mounted.history.get()).toBe(`/join/${BOARD_ID}/secret-123`);
        });
        expect(dialog.open).toBe(false);
      } finally {
        mounted.dispose();
      }
    });
  });
});
