import { ws } from "msw";
import { createMemo, flush, Show } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { BoardAction, BoardSnapshot } from "~/modules/boards/contract";
import { BoardContext, BoardStoreContext } from "~/modules/boards/client/contexts/board-context";
import { createBoardStore } from "~/modules/boards/client/stores/board-store";
import { LoadingFallback } from "~/modules/fallbacks/client/loading-fallback";
import { ParticipantsProvider } from "~/modules/participants/client/contexts/participants-context";
import { SessionContext } from "~/modules/session/client/session-context";
import {
  captureScenario,
  expectAccessible,
  expectUniqueIdsAndLabelAssociations,
  findButton,
  jsonResponse,
  mountComponent,
  queryRequired,
} from "~/test/browser-support";
import { mockApi, worker } from "~/test/msw";
import { ActiveTaskColumn } from "./active-task-column";

const BOARD_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const PARTICIPANT_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const OTHER_PARTICIPANT_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const OTHER_USER_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const BOARD_SOCKET_PATH = /\/api\/boards\/[^/]+\/ws$/;

function setupBoardServer(
  onAction: (action: BoardAction) => Response | Promise<Response>,
  initialSnapshot: BoardSnapshot,
) {
  const actions: BoardAction[] = [];
  const { requests } = mockApi(({ url, method, body }) => {
    if (url === `/api/boards/${BOARD_ID}` && method === "GET") {
      return jsonResponse(initialSnapshot);
    }
    if (url === `/api/boards/${BOARD_ID}/actions` && method === "POST") {
      const action = body as BoardAction;
      actions.push(action);
      return onAction(action);
    }
    return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
  });
  worker.use(ws.link(BOARD_SOCKET_PATH).addEventListener("connection", () => {}));
  return { requests, actions };
}

function makeSnapshot(version: number, overrides: Partial<BoardSnapshot> = {}): BoardSnapshot {
  return {
    board: {
      id: BOARD_ID,
      title: "Sprint",
      ownerId: USER_ID,
      activeTaskId: TASK_ID,
      version,
      createdAt: 1,
    },
    tasks: [
      {
        id: TASK_ID,
        text: "Estimate me",
        estimate: null,
        status: "todo",
        position: 0,
        createdAt: 1,
      },
    ],
    participants: [
      {
        id: PARTICIPANT_ID,
        userId: USER_ID,
        name: "Ada",
        lastActive: 1,
        online: true,
      },
      {
        id: OTHER_PARTICIPANT_ID,
        userId: OTHER_USER_ID,
        name: "Bob",
        lastActive: 1,
        online: false,
      },
    ],
    votes: [],
    version,
    ...overrides,
  };
}

function ActiveTaskHarness() {
  const store = createBoardStore(() => BOARD_ID);
  const board = createMemo(() => store.state.board, { name: "testBoard" });
  const userId = createMemo(() => USER_ID, { name: "testUserId" });

  return (
    <SessionContext value={userId}>
      <BoardStoreContext value={store}>
        <BoardContext value={board}>
          <ParticipantsProvider>
            <Show when={store.state.board} fallback={<LoadingFallback />}>
              <ActiveTaskColumn />
            </Show>
          </ParticipantsProvider>
        </BoardContext>
      </BoardStoreContext>
    </SessionContext>
  );
}

async function waitForVotingForm(container: Element) {
  await vi.waitFor(() => {
    const radio = queryRequired<HTMLInputElement>(container, 'input[type="radio"][value="5"]');
    expect(radio.disabled).toBe(false);
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ActiveTaskColumn voting", () => {
  it("casts a vote optimistically and shows vote values after marking the task done", async () => {
    const initial = makeSnapshot(1);
    let resolveCastVote: (response: Response) => void = () => {};
    const castVoteResponse = new Promise<Response>((resolve) => {
      resolveCastVote = resolve;
    });
    const votes = [
      { id: "vote-1", taskId: TASK_ID, participantId: PARTICIPANT_ID, vote: 5 },
      { id: "vote-2", taskId: TASK_ID, participantId: OTHER_PARTICIPANT_ID, vote: 8 },
    ];
    const { actions } = setupBoardServer((action) => {
      if (action.type === "castVote") {
        return castVoteResponse;
      }
      if (action.type === "markTaskDone") {
        return jsonResponse(
          makeSnapshot(3, {
            tasks: [
              {
                id: TASK_ID,
                text: "Estimate me",
                estimate: null,
                status: "done",
                position: 0,
                createdAt: 1,
              },
            ],
            votes,
          }),
        );
      }
      return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
    }, initial);

    await captureScenario("active-task", "optimistic vote and show votes", async () => {
      const mounted = mountComponent(() => <ActiveTaskHarness />);
      try {
        await waitForVotingForm(mounted.container);
        expect(mounted.container.textContent?.match(/Not voted/g)).toHaveLength(2);

        const radioFive = queryRequired<HTMLInputElement>(
          mounted.container,
          'input[type="radio"][aria-label="5"]',
        );
        radioFive.click();
        flush();

        await vi.waitFor(() => {
          expect(actions).toEqual([{ type: "castVote", taskId: TASK_ID, value: 5 }]);
        });
        expect(radioFive.checked).toBe(true);
        expect(radioFive.disabled).toBe(true);
        expect(mounted.container.textContent?.match(/Not voted/g)).toHaveLength(2);

        resolveCastVote(jsonResponse(makeSnapshot(2, { votes })));
        await vi.waitFor(() => {
          expect(radioFive.disabled).toBe(false);
        });
        expect(radioFive.checked).toBe(true);
        expect(mounted.container.textContent).not.toContain("Not voted");

        findButton(mounted.container, "Show").click();
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Reset votes");
        });
        expect(actions).toEqual([
          { type: "castVote", taskId: TASK_ID, value: 5 },
          { type: "markTaskDone", taskId: TASK_ID },
        ]);
        const voteValues = Array.from(mounted.container.querySelectorAll("pre"), (element) =>
          element.textContent?.trim(),
        );
        expect(voteValues.toSorted()).toEqual(["5", "8"]);

        expectUniqueIdsAndLabelAssociations(mounted.container);
        await expectAccessible(mounted.container);
      } finally {
        mounted.dispose();
      }
    });
  });

  it("rolls back an optimistic vote when casting fails", async () => {
    const existingVote = {
      id: "vote-existing",
      taskId: TASK_ID,
      participantId: PARTICIPANT_ID,
      vote: 3,
    };
    const initial = makeSnapshot(1, { votes: [existingVote] });
    let resolveCastVote: (response: Response) => void = () => {};
    const castVoteResponse = new Promise<Response>((resolve) => {
      resolveCastVote = resolve;
    });
    const { actions } = setupBoardServer((action) => {
      if (action.type === "castVote") {
        return castVoteResponse;
      }
      return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
    }, initial);

    await captureScenario("active-task", "optimistic vote rollback", async () => {
      const mounted = mountComponent(() => <ActiveTaskHarness />);
      try {
        await waitForVotingForm(mounted.container);
        const radioThree = queryRequired<HTMLInputElement>(
          mounted.container,
          'input[type="radio"][aria-label="3"]',
        );
        const radioFive = queryRequired<HTMLInputElement>(
          mounted.container,
          'input[type="radio"][aria-label="5"]',
        );
        expect(radioThree.checked).toBe(true);
        expect(radioFive.checked).toBe(false);

        radioFive.click();
        flush();
        await vi.waitFor(() => {
          expect(actions).toEqual([{ type: "castVote", taskId: TASK_ID, value: 5 }]);
        });
        expect(radioFive.checked).toBe(true);
        expect(radioThree.checked).toBe(false);

        resolveCastVote(
          jsonResponse({ error: { code: "internal_error", message: "Vote failed" } }, 500),
        );
        await vi.waitFor(() => {
          expect(radioFive.checked).toBe(false);
          expect(radioThree.checked).toBe(true);
          expect(radioFive.disabled).toBe(false);
        });
      } finally {
        mounted.dispose();
      }
    });
  });
});
