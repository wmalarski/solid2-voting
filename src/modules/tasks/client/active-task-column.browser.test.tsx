import { HttpResponse } from "msw";
import { createMemo, flush, Show } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { BoardAction, BoardSnapshot } from "~/modules/boards/contract";
import { BoardContext, BoardStoreContext } from "~/modules/boards/client/contexts/board-context";
import { createBoardStore } from "~/modules/boards/client/stores/board-store";
import { BOARD_ID, boardSnapshotMock } from "~/modules/boards/tests/mocks";
import {
  boardActionsHandler,
  boardSocketHandler,
  getBoardHandler,
} from "~/modules/boards/tests/handlers";
import { LoadingFallback } from "~/modules/fallbacks/client/loading-fallback";
import { ParticipantsProvider } from "~/modules/participants/client/contexts/participants-context";
import { participantMock } from "~/modules/participants/tests/mocks";
import { SessionContext } from "~/modules/session/client/session-context";
import { sessionMock } from "~/modules/session/tests/mocks";
import { TASK_ID, taskMock } from "~/modules/tasks/tests/mocks";
import { voteMock } from "~/modules/votes/tests/mocks";
import {
  captureScenario,
  expectAccessible,
  expectUniqueIdsAndLabelAssociations,
  findButton,
  mountComponent,
  queryRequired,
} from "~/test/browser-support";
import { worker } from "~/test/msw";
import { ActiveTaskColumn } from "./active-task-column";

const OTHER_PARTICIPANT_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const OTHER_USER_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

function setupBoardServer(
  onAction: (action: BoardAction) => Response | Promise<Response>,
  initialSnapshot: BoardSnapshot,
) {
  const actions: BoardAction[] = [];
  worker.use(
    getBoardHandler(initialSnapshot),
    boardActionsHandler(BOARD_ID, (action) => {
      actions.push(action);
      return onAction(action);
    }),
    boardSocketHandler(),
  );
  return { actions };
}

function makeSnapshot(version: number, overrides: Partial<BoardSnapshot> = {}): BoardSnapshot {
  return boardSnapshotMock({
    board: { title: "Sprint", activeTaskId: TASK_ID },
    version,
    tasks: [taskMock({ text: "Estimate me" })],
    participants: [
      participantMock({ online: true }),
      participantMock({
        id: OTHER_PARTICIPANT_ID,
        userId: OTHER_USER_ID,
        name: "Bob",
      }),
    ],
    ...overrides,
  });
}

function ActiveTaskHarness() {
  const store = createBoardStore(() => BOARD_ID);
  const board = createMemo(() => store.state.board, { name: "testBoard" });
  const userId = createMemo(() => sessionMock().userId, { name: "testUserId" });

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
      voteMock({ id: "vote-1", vote: 5 }),
      voteMock({ id: "vote-2", participantId: OTHER_PARTICIPANT_ID, vote: 8 }),
    ];
    const { actions } = setupBoardServer((action) => {
      if (action.type === "castVote") {
        return castVoteResponse;
      }
      if (action.type === "markTaskDone") {
        return HttpResponse.json(
          makeSnapshot(3, {
            tasks: [taskMock({ text: "Estimate me", status: "done" })],
            votes,
          }),
        );
      }
      return HttpResponse.json(
        { error: { code: "not_found", message: "Not found" } },
        { status: 404 },
      );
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

        resolveCastVote(HttpResponse.json(makeSnapshot(2, { votes })));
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
    const existingVote = voteMock({ id: "vote-existing", vote: 3 });
    const initial = makeSnapshot(1, { votes: [existingVote] });
    let resolveCastVote: (response: Response) => void = () => {};
    const castVoteResponse = new Promise<Response>((resolve) => {
      resolveCastVote = resolve;
    });
    const { actions } = setupBoardServer((action) => {
      if (action.type === "castVote") {
        return castVoteResponse;
      }
      return HttpResponse.json(
        { error: { code: "not_found", message: "Not found" } },
        { status: 404 },
      );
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
          HttpResponse.json(
            { error: { code: "internal_error", message: "Vote failed" } },
            { status: 500 },
          ),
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
