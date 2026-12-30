import { createRouter, memoryHistory, type RouteSectionProps } from "@solidjs/router";
import { createMemo } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { BoardsList } from "./boards-list";
import { BoardsProvider } from "./contexts/boards-context";
import { SessionContext } from "~/modules/session/client/session-context";
import type { Board, BoardSnapshot, BoardSummary } from "../contract";
import {
  captureScenario,
  expectAccessible,
  expectInvalidField,
  expectUniqueIdsAndLabelAssociations,
  findButton,
  getOpenDialog,
  jsonResponse,
  mountComponent,
  queryRequired,
} from "~/test/browser-support";
import { mockApi } from "~/test/msw";

const BOARD_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_BOARD_ID = "33333333-3333-4333-8333-333333333333";
const USER_ID = "22222222-2222-4222-8222-222222222222";

function makeBoard(overrides: Partial<Board> = {}): Board {
  return {
    id: BOARD_ID,
    title: "Sprint",
    ownerId: USER_ID,
    activeTaskId: null,
    version: 1,
    createdAt: 1,
    ...overrides,
  };
}

function makeSnapshot(overrides: Partial<BoardSnapshot> = {}): BoardSnapshot {
  const board = overrides.board ?? makeBoard();
  return {
    board,
    tasks: [],
    participants: [],
    votes: [],
    version: board.version,
    ...overrides,
  };
}

function renderBoardsList() {
  const history = memoryHistory("/");
  function Layout(props: RouteSectionProps) {
    const userId = createMemo(() => USER_ID, { name: "testSessionUserId" });
    return (
      <SessionContext value={userId}>
        <BoardsProvider>{props.children}</BoardsProvider>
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
  return jsonResponse({ error: { code: "internal_error", message } }, 503);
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
    mockApi(({ url, method }) => {
      if (url === "/api/boards" && method === "GET") {
        return boardsResponse;
      }
      return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
    });

    await captureScenario("boards-list", "loading and empty", async () => {
      const mounted = renderBoardsList();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.querySelector("h1")?.textContent).toBe("Your boards");
        });
        expect(mounted.container.querySelector("output")?.textContent).toContain("Loading...");
        expect(mounted.container.textContent).not.toContain("No boards yet.");

        resolveBoards(jsonResponse({ boards: [] }));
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
    const { requests } = mockApi(({ url, method }) => {
      if (url === "/api/boards" && method === "GET") {
        return failing
          ? boardError("Server unavailable")
          : jsonResponse({ boards: [{ ...makeBoard(), title: "After retry" }] });
      }
      return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
    });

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
        expect(
          requests.filter((request) => request.url === "/api/boards" && request.method === "GET"),
        ).toHaveLength(2);
      } finally {
        mounted.dispose();
      }
    });
  });

  it("renders boards with owner-only actions and unique labeled controls", async () => {
    const ownedBoard: BoardSummary = {
      id: BOARD_ID,
      title: "Sprint",
      ownerId: USER_ID,
      createdAt: 1,
    };
    const otherBoard: BoardSummary = {
      id: OTHER_BOARD_ID,
      title: "Community",
      ownerId: "44444444-4444-4444-8444-444444444444",
      createdAt: 2,
    };
    mockApi(({ url, method }) => {
      if (url === "/api/boards" && method === "GET") {
        return jsonResponse({ boards: [ownedBoard, otherBoard] });
      }
      return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
    });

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
    const createdSnapshot = makeSnapshot({
      board: makeBoard({ title: "Sprint" }),
    });
    const { requests } = mockApi(({ url, method }) => {
      if (url === "/api/boards" && method === "GET") {
        return jsonResponse({ boards: [] });
      }
      if (url === "/api/boards" && method === "POST") {
        return jsonResponse({ boardId: BOARD_ID, snapshot: createdSnapshot }, 201);
      }
      return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
    });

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
        const createRequest = requests.find(
          (request) => request.url === "/api/boards" && request.method === "POST",
        );
        expect(createRequest?.body).toEqual({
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
    const initialBoard = makeBoard({ title: "Old title" });
    const updatedBoard = makeBoard({ title: "New title", version: 2 });
    const { requests } = mockApi(({ url, method }) => {
      if (url === "/api/boards" && method === "GET") {
        return jsonResponse({
          boards: [
            {
              id: initialBoard.id,
              title: initialBoard.title,
              ownerId: initialBoard.ownerId,
              createdAt: initialBoard.createdAt,
            },
          ],
        });
      }
      if (url === `/api/boards/${BOARD_ID}` && method === "PATCH") {
        return jsonResponse(makeSnapshot({ board: updatedBoard }));
      }
      return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
    });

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
        const renameRequest = requests.find(
          (request) => request.url === `/api/boards/${BOARD_ID}` && request.method === "PATCH",
        );
        expect(renameRequest?.body).toEqual({ title: "New title" });
      } finally {
        mounted.dispose();
      }
    });
  });

  it("validates and submits the join board dialog", async () => {
    mockApi(({ url, method }) => {
      if (url === "/api/boards" && method === "GET") {
        return jsonResponse({ boards: [] });
      }
      return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
    });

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
