import * as v from "valibot";
import { apiRequest } from "~/integrations/api-client";
import { boardSnapshotSchema, type BoardSnapshot } from "~/modules/boards/contract";
import {
  inviteCreatedSchema,
  invitePreviewSchema,
  inviteSchema,
  type CreateInviteCommand,
  type Invite,
  type InviteCreated,
  type InvitePreview,
} from "../contract";

const invitesResponseSchema = v.object({
  invites: v.array(inviteSchema),
});

const inviteResponseSchema = v.object({
  invite: inviteSchema,
});

function invitePath(boardId: string, token: string): string {
  return `/api/invites/${encodeURIComponent(boardId)}/${encodeURIComponent(token)}`;
}

export function fetchInvitePreview(
  boardId: string,
  token: string,
  signal?: AbortSignal,
): Promise<InvitePreview> {
  return apiRequest(invitePath(boardId, token), invitePreviewSchema, { signal });
}

export function joinBoardWithInvite(
  boardId: string,
  token: string,
  name: string,
): Promise<BoardSnapshot> {
  return apiRequest(`${invitePath(boardId, token)}/join`, boardSnapshotSchema, {
    method: "POST",
    body: { name },
  });
}

export async function fetchBoardInvites(boardId: string, signal?: AbortSignal): Promise<Invite[]> {
  const result = await apiRequest(
    `/api/boards/${encodeURIComponent(boardId)}/invites`,
    invitesResponseSchema,
    { signal },
  );
  return result.invites;
}

export function createBoardInvite(
  boardId: string,
  input: CreateInviteCommand,
  signal?: AbortSignal,
): Promise<InviteCreated> {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}/invites`, inviteCreatedSchema, {
    method: "POST",
    body: input,
    signal,
  });
}

export async function revokeBoardInvite(
  boardId: string,
  inviteId: string,
  signal?: AbortSignal,
): Promise<Invite> {
  const result = await apiRequest(
    `/api/boards/${encodeURIComponent(boardId)}/invites/${encodeURIComponent(inviteId)}`,
    inviteResponseSchema,
    { method: "DELETE", signal },
  );
  return result.invite;
}
