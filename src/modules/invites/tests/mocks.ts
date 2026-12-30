import { boardMock } from "../../boards/tests/mocks";
import { USER_ID } from "../../session/tests/mocks";
import type { Invite, InviteCreated, InvitePreview } from "../contract";

export function inviteMock(overrides: Partial<Invite> = {}): Invite {
  return {
    id: "66666666-6666-4666-8666-666666666666",
    validTo: null,
    maxUses: null,
    uses: 0,
    revokedAt: null,
    createdAt: 1,
    createdBy: USER_ID,
    ...overrides,
  };
}

type InviteCreatedMockOverrides = Partial<Omit<InviteCreated, "invite">> & {
  invite?: Partial<Invite>;
};

export function inviteCreatedMock(overrides: InviteCreatedMockOverrides = {}): InviteCreated {
  const invite = inviteMock(overrides.invite);
  const secret = overrides.secret ?? "secret";
  const code = overrides.code ?? `${invite.id}.${secret}`;
  return { invite, secret, code };
}

type InvitePreviewMockOverrides = {
  board?: Partial<InvitePreview["board"]>;
  invite?: Partial<Invite>;
};

export function invitePreviewMock(overrides: InvitePreviewMockOverrides = {}): InvitePreview {
  const { id, title } = boardMock(overrides.board);
  return {
    board: { id, title },
    invite: inviteMock(overrides.invite),
  };
}
