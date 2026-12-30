import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { BOARD_ID } from "~/modules/boards/tests/mocks";
import { inviteCreatedMock, inviteMock } from "~/modules/invites/tests/mocks";
import {
  boardInvitesHandler,
  createInviteHandler,
  revokeInviteHandler,
} from "~/modules/invites/tests/handlers";
import { BoardInviteDialog } from "./board-invite-dialog";
import {
  captureScenario,
  expectAccessible,
  expectUniqueIdsAndLabelAssociations,
  findButton,
  getOpenDialog,
  mountComponent,
  queryRequired,
} from "~/test/browser-support";
import { worker } from "~/test/msw";

const INVITE_CREATED = "44444444-4444-4444-8444-444444444444";
const SECRET = "secret-123";

function stubClipboard(writeText: (text: string) => Promise<void>) {
  const originalOwn = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  return () => {
    if (originalOwn) {
      Object.defineProperty(navigator, "clipboard", originalOwn);
    } else {
      Reflect.deleteProperty(navigator, "clipboard");
    }
  };
}

function renderInviteDialog() {
  return mountComponent(() => <BoardInviteDialog boardId={BOARD_ID} />);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("BoardInviteDialog", () => {
  it("loads invites and displays active, expired, exhausted, and revoked statuses", async () => {
    const now = Date.now();
    const invites = [
      inviteMock({ validTo: now + 60_000, maxUses: 5, uses: 1 }),
      inviteMock({ id: "invite-unlimited", validTo: null, maxUses: null, uses: 0 }),
      inviteMock({ id: "invite-expired", validTo: now - 60_000 }),
      inviteMock({ id: "invite-exhausted", maxUses: 1, uses: 1 }),
      inviteMock({ id: "invite-revoked", revokedAt: now - 1_000 }),
    ];
    let resolveInvites: (response: Response) => void = () => {};
    const invitesResponse = new Promise<Response>((resolve) => {
      resolveInvites = resolve;
    });
    let loadStarted = false;
    worker.use(
      http.get("/api/boards/:boardId/invites", () => {
        loadStarted = true;
        return invitesResponse;
      }),
    );

    await captureScenario("board-invite-dialog", "statuses", async () => {
      const mounted = renderInviteDialog();
      try {
        findButton(mounted.container, "Invites").click();
        const dialog = getOpenDialog(mounted.container);
        await vi.waitFor(() => {
          expect(loadStarted).toBe(true);
        });
        expect(dialog.textContent).not.toContain("No invite links yet.");

        resolveInvites(HttpResponse.json({ invites }));
        await vi.waitFor(() => {
          expect(dialog.textContent).toContain("Uses: 1 / 5");
          expect(dialog.textContent).toContain("Expired");
          expect(dialog.textContent).toContain("Exhausted");
          expect(dialog.textContent).toContain("Revoked");
        });
        expect(dialog.textContent).toContain("Uses: 0");
        expect(dialog.querySelectorAll("ul li")).toHaveLength(5);
        expect(
          [...dialog.querySelectorAll("button")].filter(
            (button) => button.textContent?.trim() === "Revoke",
          ),
        ).toHaveLength(2);

        expectUniqueIdsAndLabelAssociations(mounted.container);
        await expectAccessible(mounted.container);
      } finally {
        mounted.dispose();
      }
    });
  });

  it("ignores an in-flight create request after closing and reopening", async () => {
    const created = inviteCreatedMock({
      invite: {
        id: INVITE_CREATED,
        validTo: null,
        maxUses: 1,
        uses: 0,
      },
      secret: SECRET,
    });
    let resolveCreate: (response: Response) => void = () => {};
    const createResponse = new Promise<Response>((resolve) => {
      resolveCreate = resolve;
    });
    let createRequests = 0;
    let inviteLoads = 0;
    worker.use(
      http.get("/api/boards/:boardId/invites", () => {
        inviteLoads += 1;
        return HttpResponse.json({ invites: [] });
      }),
      http.post("/api/boards/:boardId/invites", () => {
        createRequests += 1;
        return createResponse;
      }),
    );

    await captureScenario("board-invite-dialog", "close during create", async () => {
      const mounted = renderInviteDialog();
      try {
        findButton(mounted.container, "Invites").click();
        const dialog = getOpenDialog(mounted.container);
        await vi.waitFor(() => {
          expect(dialog.textContent).toContain("No invite links yet.");
        });

        findButton(dialog, "Create invite link").click();
        await vi.waitFor(() => {
          expect(createRequests).toBe(1);
        });
        expect(findButton(dialog, "Create invite link").disabled).toBe(true);

        findButton(dialog, "Close").click();
        await vi.waitFor(() => {
          expect(dialog.open).toBe(false);
        });

        findButton(mounted.container, "Invites").click();
        const reopened = getOpenDialog(mounted.container);
        await vi.waitFor(() => {
          expect(inviteLoads).toBe(2);
        });
        await vi.waitFor(() => {
          expect(reopened.textContent).toContain("No invite links yet.");
        });
        expect(findButton(reopened, "Create invite link").disabled).toBe(false);
        expect(reopened.textContent).not.toContain("Invite link created.");

        resolveCreate(HttpResponse.json(created));
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(reopened.textContent).not.toContain("Invite link created.");
        expect(reopened.textContent).toContain("No invite links yet.");
        expect(findButton(reopened, "Create invite link").disabled).toBe(false);
      } finally {
        mounted.dispose();
      }
    });
  });

  it("validates, creates, copies, and revokes invite links", async () => {
    const seededInvite = inviteMock({ validTo: Date.now() + 60_000, maxUses: 5, uses: 1 });
    const writeText = vi.fn<(text: string) => Promise<void>>(async () => {});
    const restoreClipboard = stubClipboard(writeText);
    const validTo = Date.parse("2099-01-01T12:00");
    const created = inviteCreatedMock({
      invite: {
        id: INVITE_CREATED,
        validTo,
        maxUses: 5,
        uses: 0,
      },
      secret: SECRET,
    });
    let createdBody: unknown;
    let revokedInviteId: string | undefined;
    worker.use(
      boardInvitesHandler([seededInvite]),
      createInviteHandler(created, (command) => {
        createdBody = command;
      }),
      revokeInviteHandler({ ...seededInvite, revokedAt: Date.now() }, (inviteId) => {
        revokedInviteId = inviteId;
      }),
    );

    try {
      await captureScenario("board-invite-dialog", "create copy revoke", async () => {
        const mounted = renderInviteDialog();
        try {
          findButton(mounted.container, "Invites").click();
          const dialog = getOpenDialog(mounted.container);
          await vi.waitFor(() => {
            expect(dialog.textContent).toContain("Uses: 1 / 5");
          });

          const form = queryRequired<HTMLFormElement>(dialog, "form");
          const maxUses = queryRequired<HTMLInputElement>(dialog, 'input[name="maxUses"]');
          const expiresAt = queryRequired<HTMLInputElement>(dialog, 'input[name="expiresAt"]');

          form.noValidate = true;
          maxUses.value = "0";
          findButton(dialog, "Create invite link").click();
          await vi.waitFor(() => {
            expect(dialog.textContent).toContain(
              "Maximum uses must be a whole number between 1 and 100000.",
            );
          });
          form.noValidate = false;

          maxUses.value = "";
          expiresAt.value = "2020-01-01T00:00";
          findButton(dialog, "Create invite link").click();
          await vi.waitFor(() => {
            expect(dialog.textContent).toContain("Expiry must be a future date.");
          });

          maxUses.value = "5";
          expiresAt.value = "2099-01-01T12:00";
          findButton(dialog, "Create invite link").click();

          await vi.waitFor(() => {
            expect(dialog.textContent).toContain("Invite link created.");
          });
          const expectedUrl = `${window.location.origin}/join/${BOARD_ID}/${SECRET}`;
          const linkInput = queryRequired<HTMLInputElement>(
            dialog,
            'input[aria-label="Invite link"]',
          );
          expect(linkInput.value).toBe(expectedUrl);
          expect(dialog.textContent).toContain("Uses: 0 / 5");
          expect(createdBody).toEqual({
            maxUses: 5,
            validTo: Date.parse("2099-01-01T12:00"),
          });
          findButton(dialog, "Copy").click();
          await vi.waitFor(() => {
            expect(writeText).toHaveBeenCalledWith(expectedUrl);
            expect(dialog.textContent).toContain("Copied");
          });

          writeText.mockRejectedValueOnce(new Error("Clipboard unavailable"));
          findButton(dialog, "Copied").click();
          await vi.waitFor(() => {
            expect(dialog.textContent).toContain("Clipboard unavailable");
          });
          expect(
            [...dialog.querySelectorAll("button")].some(
              (button) => button.textContent?.trim() === "Copy",
            ),
          ).toBe(true);

          expectUniqueIdsAndLabelAssociations(mounted.container);
          await expectAccessible(mounted.container);

          const findSeededRow = () =>
            [...dialog.querySelectorAll("li")].find((row) =>
              row.textContent?.includes("Uses: 1 / 5"),
            );
          const seededRow = findSeededRow();
          if (!seededRow) {
            throw new Error("Expected seeded invite row");
          }
          findButton(seededRow, "Revoke").click();
          await vi.waitFor(() => {
            expect(findSeededRow()?.textContent).toContain("Revoked");
          });
          const revokedRow = findSeededRow();
          expect(
            [...(revokedRow?.querySelectorAll("button") ?? [])].some(
              (button) => button.textContent?.trim() === "Revoke",
            ),
          ).toBe(false);
          expect(revokedInviteId).toBe(seededInvite.id);
        } finally {
          mounted.dispose();
        }
      });
    } finally {
      restoreClipboard();
    }
  });
});
