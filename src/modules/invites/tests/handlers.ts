import { http, HttpResponse } from "msw";
import type { BoardSnapshot } from "../../boards/contract";
import { boardSnapshotMock } from "../../boards/tests/mocks";
import type {
  CreateInviteCommand,
  Invite,
  InviteCreated,
  InvitePreview,
  JoinWithInviteCommand,
} from "../contract";
import { inviteCreatedMock, inviteMock, invitePreviewMock } from "./mocks";

export function boardInvitesHandler(invites: Invite[] = []) {
  return http.get("/api/boards/:boardId/invites", () => HttpResponse.json({ invites }));
}

export function createInviteHandler(
  created: InviteCreated = inviteCreatedMock(),
  onRequest?: (command: CreateInviteCommand) => void,
) {
  return http.post("/api/boards/:boardId/invites", async ({ request }) => {
    onRequest?.((await request.json()) as CreateInviteCommand);
    return HttpResponse.json(created);
  });
}

export function revokeInviteHandler(
  invite: Invite = inviteMock({ revokedAt: 1 }),
  onRequest?: (inviteId: string) => void,
) {
  return http.delete("/api/boards/:boardId/invites/:inviteId", ({ params }) => {
    onRequest?.(String(params.inviteId));
    return HttpResponse.json({ invite });
  });
}

export function invitePreviewHandler(preview: InvitePreview = invitePreviewMock()) {
  return http.get("/api/invites/:boardId/:token", () => HttpResponse.json(preview));
}

export function joinInviteHandler(
  snapshot: BoardSnapshot = boardSnapshotMock(),
  onRequest?: (command: JoinWithInviteCommand) => void,
) {
  return http.post("/api/invites/:boardId/:token/join", async ({ request }) => {
    onRequest?.((await request.json()) as JoinWithInviteCommand);
    return HttpResponse.json(snapshot);
  });
}
