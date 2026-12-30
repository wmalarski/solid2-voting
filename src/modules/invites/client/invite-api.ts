import { apiRequest } from "~/integrations/api-client";
import type { BoardSnapshot } from "~/modules/boards/contract";
import type { CreateInviteCommand, Invite, InviteCreated, InvitePreview } from "../contract";

function invitePath(boardId: string, token: string): string {
  return `/api/invites/${encodeURIComponent(boardId)}/${encodeURIComponent(token)}`;
}

export function fetchInvitePreview(boardId: string, token: string): Promise<InvitePreview> {
  return apiRequest(invitePath(boardId, token));
}

export function joinBoardWithInvite(
  boardId: string,
  token: string,
  name: string,
): Promise<BoardSnapshot> {
  return apiRequest(`${invitePath(boardId, token)}/join`, {
    method: "POST",
    body: { name },
  });
}

export async function fetchBoardInvites(boardId: string): Promise<Invite[]> {
  const result = await apiRequest<{ invites: Invite[] }>(
    `/api/boards/${encodeURIComponent(boardId)}/invites`,
  );
  return result.invites;
}

export function createBoardInvite(
  boardId: string,
  input: CreateInviteCommand,
): Promise<InviteCreated> {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}/invites`, {
    method: "POST",
    body: input,
  });
}

export async function revokeBoardInvite(boardId: string, inviteId: string): Promise<Invite> {
  const result = await apiRequest<{ invite: Invite }>(
    `/api/boards/${encodeURIComponent(boardId)}/invites/${encodeURIComponent(inviteId)}`,
    { method: "DELETE" },
  );
  return result.invite;
}
