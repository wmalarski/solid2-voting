import { HttpResponse } from "msw";
import { Show } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { BoardAction, BoardSnapshot } from "~/modules/boards/contract";
import { BoardStoreContext } from "~/modules/boards/client/contexts/board-context";
import { createBoardStore } from "~/modules/boards/client/stores/board-store";
import {
  boardActionsHandler,
  boardSocketHandler,
  getBoardHandler,
} from "~/modules/boards/tests/handlers";
import { BOARD_ID, boardSnapshotMock } from "~/modules/boards/tests/mocks";
import { LoadingFallback } from "~/modules/fallbacks/client/loading-fallback";
import { TASK_ID, taskMock } from "~/modules/tasks/tests/mocks";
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
import { TaskActionMenu } from "./task-action-menu";

function makeSnapshot(version: number, overrides: Partial<BoardSnapshot> = {}): BoardSnapshot {
  return boardSnapshotMock({
    version,
    tasks: [taskMock({ text: "Original task" })],
    ...overrides,
  });
}

function setupBoardServer(
  initialSnapshot: BoardSnapshot,
  onAction: (action: BoardAction) => Response | Promise<Response>,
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

function TaskActionHarness() {
  const store = createBoardStore(() => BOARD_ID);
  const task = taskMock({ text: "Original task" });

  return (
    <BoardStoreContext value={store}>
      <Show when={store.state.status === "connected"} fallback={<LoadingFallback />}>
        <p>{store.state.tasks[0]?.text}</p>
        <TaskActionMenu task={task} />
      </Show>
    </BoardStoreContext>
  );
}

function findMenuItem(container: Element, label: string): HTMLButtonElement {
  const item = [...container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(
    (candidate) => candidate.textContent?.trim() === label,
  );
  if (!item) {
    throw new Error(`Expected menu item ${label}`);
  }
  return item;
}

function openTaskDialog(container: Element, label: string): HTMLDialogElement {
  queryRequired<HTMLButtonElement>(container, 'button[aria-label="Open"]').click();
  findMenuItem(container, label).click();
  return getOpenDialog(container);
}

function actionError(message: string): Response {
  return HttpResponse.json({ error: { code: "internal_error", message } }, { status: 500 });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TaskActionMenu dialogs", () => {
  it("handles delete errors, resets on close, and deletes on retry", async () => {
    let deleteAttempts = 0;
    const { actions } = setupBoardServer(makeSnapshot(1), (action) => {
      if (action.type === "deleteTask") {
        deleteAttempts += 1;
        if (deleteAttempts === 1) {
          return actionError("Delete failed");
        }
        return HttpResponse.json(makeSnapshot(2, { tasks: [] }));
      }
      return HttpResponse.json(
        { error: { code: "not_found", message: "Unexpected action" } },
        { status: 404 },
      );
    });

    await captureScenario("task-action-menu", "delete dialog", async () => {
      const mounted = mountComponent(() => <TaskActionHarness />);
      try {
        await vi.waitFor(() => {
          expect(mounted.container.querySelector('button[aria-label="Open"]')).not.toBeNull();
        });

        const dialog = openTaskDialog(mounted.container, "Delete");
        expect(dialog.textContent).toContain("Delete task");
        findButton(dialog, "Delete").click();
        await vi.waitFor(() => {
          expect(dialog.textContent).toContain("Delete failed");
        });
        expect(dialog.open).toBe(true);
        expect(actions).toEqual([{ type: "deleteTask", taskId: TASK_ID }]);
        expectUniqueIdsAndLabelAssociations(mounted.container);
        await expectAccessible(mounted.container);

        findButton(dialog, "Close").click();
        await vi.waitFor(() => {
          expect(dialog.open).toBe(false);
          expect(dialog.textContent).not.toContain("Delete failed");
        });

        const reopened = openTaskDialog(mounted.container, "Delete");
        expect(reopened.textContent).not.toContain("Delete failed");
        findButton(reopened, "Delete").click();
        await vi.waitFor(() => {
          expect(reopened.open).toBe(false);
        });
        expect(actions).toEqual([
          { type: "deleteTask", taskId: TASK_ID },
          { type: "deleteTask", taskId: TASK_ID },
        ]);
      } finally {
        mounted.dispose();
      }
    });
  });

  it("validates updates, shows update errors, resets on close, and saves", async () => {
    let updateAttempts = 0;
    const { actions } = setupBoardServer(makeSnapshot(1), (action) => {
      if (action.type === "updateTask") {
        updateAttempts += 1;
        if (updateAttempts === 1) {
          return actionError("Update failed");
        }
        return HttpResponse.json(
          makeSnapshot(2, { tasks: [taskMock({ text: action.patch.text })] }),
        );
      }
      return HttpResponse.json(
        { error: { code: "not_found", message: "Unexpected action" } },
        { status: 404 },
      );
    });

    await captureScenario("task-action-menu", "update dialog", async () => {
      const mounted = mountComponent(() => <TaskActionHarness />);
      try {
        await vi.waitFor(() => {
          expect(mounted.container.querySelector('button[aria-label="Open"]')).not.toBeNull();
        });

        const dialog = openTaskDialog(mounted.container, "Update");
        expect(dialog.textContent).toContain("Update task");
        const input = queryRequired<HTMLInputElement>(dialog, 'input[name="text"]');
        expect(input.value).toBe("Original task");

        input.value = "   ";
        findButton(dialog, "Save").click();
        await vi.waitFor(() => {
          expect(dialog.textContent).toContain("This field is required.");
        });
        expectInvalidField(dialog, input, "This field is required.");
        expect(actions).toEqual([]);
        await expectAccessible(mounted.container);

        input.value = "Task changed";
        findButton(dialog, "Save").click();
        await vi.waitFor(() => {
          expect(dialog.textContent).toContain("Update failed");
        });
        expect(dialog.open).toBe(true);
        expect(actions).toEqual([
          { type: "updateTask", taskId: TASK_ID, patch: { text: "Task changed" } },
        ]);

        findButton(dialog, "Close").click();
        await vi.waitFor(() => {
          expect(dialog.open).toBe(false);
          expect(dialog.textContent).not.toContain("Update failed");
          expect(dialog.textContent).not.toContain("This field is required.");
        });

        const reopened = openTaskDialog(mounted.container, "Update");
        const reopenedInput = queryRequired<HTMLInputElement>(reopened, 'input[name="text"]');
        expect(reopenedInput.value).toBe("Original task");
        expect(reopened.textContent).not.toContain("Update failed");

        reopenedInput.value = "Updated task";
        findButton(reopened, "Save").click();
        await vi.waitFor(() => {
          expect(reopened.open).toBe(false);
          expect(mounted.container.textContent).toContain("Updated task");
        });
        expect(actions).toEqual([
          { type: "updateTask", taskId: TASK_ID, patch: { text: "Task changed" } },
          { type: "updateTask", taskId: TASK_ID, patch: { text: "Updated task" } },
        ]);
      } finally {
        mounted.dispose();
      }
    });
  });
});
