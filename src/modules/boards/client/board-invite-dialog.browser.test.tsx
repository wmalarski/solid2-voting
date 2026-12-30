import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { Invite, InviteCreated } from "~/modules/invites/contract";
import { BoardInviteDialog } from "./board-invite-dialog";
import {
  captureScenario,
  expectAccessible,
  expectUniqueIdsAndLabelAssociations,
  findButton,
  getOpenDialog,
  jsonResponse,
  mountComponent,
  queryRequired,
} from "~/test/browser-support";
import { mockApi } from "~/test/msw";

const BOARD_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const INVITE_ACTIVE = "33333333-3333-4333-8333-333333333333";
const INVITE_CREATED = "44444444-4444-4444-8444-444444444444";
const SECRET = "secret-123";

function makeInvite(overrides: Partial<Invite> = {}): Invite {
  return {
    id: INVITE_ACTIVE,
    validTo: Date.now() + 60_000,
    maxUses: 5,
    uses: 1,
    revokedAt: null,
    createdAt: 1,
    createdBy: USER_ID,
    ...overrides,
  };
}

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
    const invites: Invite[] = [
      makeInvite({ id: INVITE_ACTIVE, validTo: now + 60_000, maxUses: 5, uses: 1 }),
      makeInvite({ id: "invite-unlimited", validTo: null, maxUses: null, uses: 0 }),
      makeInvite({ id: "invite-expired", validTo: now - 60_000 }),
      makeInvite({ id: "invite-exhausted", maxUses: 1, uses: 1 }),
      makeInvite({ id: "invite-revoked", revokedAt: now - 1_000 }),
    ];
    let resolveInvites: (response: Response) => void = () => {};
    const invitesResponse = new Promise<Response>((resolve) => {
      resolveInvites = resolve;
    });
    const { requests } = mockApi(({ url, method }) => {
      if (url === `/api/boards/${BOARD_ID}/invites` && method === "GET") {
        return invitesResponse;
      }
      return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
    });

    await captureScenario("board-invite-dialog", "statuses", async () => {
      const mounted = renderInviteDialog();
      try {
        findButton(mounted.container, "Invites").click();
        const dialog = getOpenDialog(mounted.container);
        await vi.waitFor(() => {
          expect(
            requests.some(
              (request) =>
                request.url === `/api/boards/${BOARD_ID}/invites` && request.method === "GET",
            ),
          ).toBe(true);
        });
        expect(dialog.textContent).not.toContain("No invite links yet.");

        resolveInvites(jsonResponse({ invites }));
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

  it("validates, creates, copies, and revokes invite links", async () => {
    const seededInvite = makeInvite();
    const createdInvite = makeInvite({
      id: INVITE_CREATED,
      validTo: Date.parse("2099-01-01T12:00"),
      maxUses: 5,
      uses: 0,
    });
    const createdPayload: InviteCreated = {
      invite: createdInvite,
      secret: SECRET,
      code: `${BOARD_ID}.${SECRET}`,
    };
    const writeText = vi.fn<(text: string) => Promise<void>>(async () => {});
    const restoreClipboard = stubClipboard(writeText);
    const { requests } = mockApi(({ url, method, body }) => {
      if (url === `/api/boards/${BOARD_ID}/invites` && method === "GET") {
        return jsonResponse({ invites: [seededInvite] });
      }
      if (url === `/api/boards/${BOARD_ID}/invites` && method === "POST") {
        const input = body as { maxUses: number; validTo: number };
        return jsonResponse({
          invite: { ...createdInvite, validTo: input.validTo },
          secret: SECRET,
          code: `${BOARD_ID}.${SECRET}`,
        });
      }
      if (url === `/api/boards/${BOARD_ID}/invites/${INVITE_ACTIVE}` && method === "DELETE") {
        return jsonResponse({
          invite: { ...seededInvite, revokedAt: Date.now() },
        });
      }
      return jsonResponse({ error: { code: "not_found", message: "Not found" } }, 404);
    });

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
          const createRequest = requests.find(
            (request) =>
              request.url === `/api/boards/${BOARD_ID}/invites` && request.method === "POST",
          );
          expect(createRequest?.body).toEqual({
            maxUses: 5,
            validTo: Date.parse("2099-01-01T12:00"),
          });
          expect(createdPayload.invite.maxUses).toBe(5);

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
          const revokeRequest = requests.find(
            (request) =>
              request.url === `/api/boards/${BOARD_ID}/invites/${INVITE_ACTIVE}` &&
              request.method === "DELETE",
          );
          expect(revokeRequest).toBeTruthy();
        } finally {
          mounted.dispose();
        }
      });
    } finally {
      restoreClipboard();
    }
  });
});
