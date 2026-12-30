import { describe, expect, it } from "vite-plus/test";
import { BOARD_ID, boardSnapshotMock } from "~/modules/boards/tests/mocks";
import { inviteCreatedMock, inviteMock, invitePreviewMock } from "~/modules/invites/tests/mocks";
import {
  boardInvitesHandler,
  createInviteHandler,
  invitePreviewHandler,
  joinInviteHandler,
  revokeInviteHandler,
} from "~/modules/invites/tests/handlers";
import { captureScenario } from "~/test/browser-support";
import { worker } from "~/test/msw";
import {
  createBoardInvite,
  fetchBoardInvites,
  fetchInvitePreview,
  joinBoardWithInvite,
  revokeBoardInvite,
} from "./invite-api";

const TOKEN = "secret-123";

describe("invite API", () => {
  it("round-trips invite list, create, revoke, preview, and join responses", async () => {
    const invite = inviteMock({
      validTo: Date.parse("2099-01-01T12:00"),
      maxUses: 5,
      uses: 1,
    });
    const createdInvite = inviteMock({
      id: "44444444-4444-4444-8444-444444444444",
      validTo: Date.parse("2099-01-01T12:00"),
      maxUses: 5,
      uses: 0,
    });
    const created = inviteCreatedMock({ invite: createdInvite, secret: TOKEN });
    const preview = invitePreviewMock({
      board: { title: "Sprint" },
      invite,
    });
    const joinedSnapshot = boardSnapshotMock({
      board: { title: "Sprint", activeTaskId: null },
    });
    let createCommand: unknown;
    let joinCommand: unknown;
    let revokedInviteId: string | undefined;

    worker.use(
      boardInvitesHandler([invite]),
      createInviteHandler(created, (command) => {
        createCommand = command;
      }),
      revokeInviteHandler({ ...invite, revokedAt: 2 }, (inviteId) => {
        revokedInviteId = inviteId;
      }),
      invitePreviewHandler(preview),
      joinInviteHandler(joinedSnapshot, (command) => {
        joinCommand = command;
      }),
    );

    await captureScenario("invite-api", "round-trip", async () => {
      await expect(fetchBoardInvites(BOARD_ID)).resolves.toEqual([invite]);
      await expect(
        createBoardInvite(BOARD_ID, { maxUses: 5, validTo: Date.parse("2099-01-01T12:00") }),
      ).resolves.toEqual(created);
      await expect(revokeBoardInvite(BOARD_ID, invite.id)).resolves.toEqual({
        ...invite,
        revokedAt: 2,
      });
      await expect(fetchInvitePreview(BOARD_ID, TOKEN)).resolves.toEqual(preview);
      await expect(joinBoardWithInvite(BOARD_ID, TOKEN, "Ada")).resolves.toEqual(joinedSnapshot);

      expect(createCommand).toEqual({ maxUses: 5, validTo: Date.parse("2099-01-01T12:00") });
      expect(joinCommand).toEqual({ name: "Ada" });
      expect(revokedInviteId).toBe(invite.id);
    });
  });
});
