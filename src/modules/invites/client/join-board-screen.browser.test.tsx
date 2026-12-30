import { createRouter, memoryHistory, type RouteSectionProps } from "@solidjs/router";
import { http, HttpResponse } from "msw";
import { createMemo } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { m } from "~/paraglide/messages.js";
import { boardListHandler } from "~/modules/boards/tests/handlers";
import { BOARD_ID, boardSnapshotMock } from "~/modules/boards/tests/mocks";
import { BoardsProvider } from "~/modules/boards/client/contexts/boards-context";
import { invitePreviewMock } from "~/modules/invites/tests/mocks";
import { SessionContext } from "~/modules/session/client/session-context";
import { sessionMock } from "~/modules/session/tests/mocks";
import {
  captureScenario,
  expectAccessible,
  expectInvalidField,
  findButton,
  mountComponent,
  queryRequired,
} from "~/test/browser-support";
import { worker } from "~/test/msw";
import { JoinBoardScreen } from "./join-board-screen";

const TOKEN = "secret-123";
const RESPONSE_DELAY_MS = 200;

async function waitForLoadingFallback(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, RESPONSE_DELAY_MS));
}

function renderJoinBoardScreen() {
  const history = memoryHistory(`/join/${BOARD_ID}/${TOKEN}`);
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
      { path: "/boards/:boardId", component: () => <p>Board route</p> },
      { path: "/join/:boardId/:token", component: JoinBoardScreen },
    ],
    history,
  });
  return { history, ...mountComponent(() => <Router>{Layout}</Router>) };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("JoinBoardScreen", () => {
  it("shows an invalid invite message and navigates back", async () => {
    worker.use(
      boardListHandler(),
      http.get("/api/invites/:boardId/:token", async () => {
        await waitForLoadingFallback();
        return HttpResponse.json(
          { error: { code: "invite_invalid", message: "Invite is invalid" } },
          { status: 404 },
        );
      }),
    );

    await captureScenario("join-board-screen", "invalid invite", async () => {
      const mounted = renderJoinBoardScreen();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain(m.invites_invalid());
        });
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

  it("shows a network error when the preview request fails", async () => {
    worker.use(
      boardListHandler(),
      http.get("/api/invites/:boardId/:token", async () => {
        await waitForLoadingFallback();
        return HttpResponse.error();
      }),
    );

    await captureScenario("join-board-screen", "network error", async () => {
      const mounted = renderJoinBoardScreen();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain(m.error_network());
        });
        expect(mounted.container.textContent).toContain(
          m.error_description({ message: m.error_network() }),
        );
        await expectAccessible(mounted.container);
      } finally {
        mounted.dispose();
      }
    });
  });

  it("validates and submits the join form", async () => {
    const preview = invitePreviewMock({ board: { title: "Sprint" } });
    let resolveJoin: (response: Response) => void = () => {};
    const joinResponse = new Promise<Response>((resolve) => {
      resolveJoin = resolve;
    });
    let joinBody: unknown;
    worker.use(
      boardListHandler(),
      http.get("/api/invites/:boardId/:token", async () => {
        await waitForLoadingFallback();
        return HttpResponse.json(preview);
      }),
      http.post("/api/invites/:boardId/:token/join", async ({ request }) => {
        joinBody = await request.json();
        return joinResponse;
      }),
    );

    await captureScenario("join-board-screen", "join form", async () => {
      const mounted = renderJoinBoardScreen();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Join Sprint");
          expect(mounted.container.textContent).toContain(m.join_description());
        });
        const username = queryRequired<HTMLInputElement>(
          mounted.container,
          'input[name="username"]',
        );

        username.value = "   ";
        findButton(mounted.container, m.join_submit()).click();
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain(m.validation_required());
        });
        expectInvalidField(mounted.container, username, m.validation_required());
        await expectAccessible(mounted.container);

        username.value = " Ada ";
        findButton(mounted.container, m.join_submit()).click();
        await vi.waitFor(() => {
          expect(joinBody).toEqual({ name: "Ada" });
        });
        expect(findButton(mounted.container, m.join_submit()).disabled).toBe(true);

        resolveJoin(
          HttpResponse.json(boardSnapshotMock({ board: { title: "Sprint", activeTaskId: null } })),
        );
        await vi.waitFor(() => {
          expect(mounted.history.get()).toBe(`/boards/${BOARD_ID}`);
        });
      } finally {
        mounted.dispose();
      }
    });
  });

  it("shows join failures and invalid invite errors without leaving the form", async () => {
    const preview = invitePreviewMock({ board: { title: "Sprint" } });
    let attempts = 0;
    worker.use(
      boardListHandler(),
      http.get("/api/invites/:boardId/:token", async () => {
        await waitForLoadingFallback();
        return HttpResponse.json(preview);
      }),
      http.post("/api/invites/:boardId/:token/join", () => {
        attempts += 1;
        if (attempts === 1) {
          return HttpResponse.json(
            { error: { code: "conflict", message: "Name already taken" } },
            { status: 409 },
          );
        }
        return HttpResponse.json(
          { error: { code: "invite_invalid", message: "Invite expired" } },
          { status: 404 },
        );
      }),
    );

    await captureScenario("join-board-screen", "join failure", async () => {
      const mounted = renderJoinBoardScreen();
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Join Sprint");
        });
        const username = queryRequired<HTMLInputElement>(
          mounted.container,
          'input[name="username"]',
        );
        username.value = "Ada";
        findButton(mounted.container, m.join_submit()).click();
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Name already taken");
        });
        expect(mounted.history.get()).toBe(`/join/${BOARD_ID}/${TOKEN}`);

        findButton(mounted.container, m.join_submit()).click();
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain(m.invites_invalid());
        });
        expect(mounted.history.get()).toBe(`/join/${BOARD_ID}/${TOKEN}`);
        expect(attempts).toBe(2);
      } finally {
        mounted.dispose();
      }
    });
  });
});
