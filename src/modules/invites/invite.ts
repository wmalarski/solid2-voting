export type Invite = {
  id: string;
  validTo: number | null;
  maxUses: number | null;
  uses: number;
  revokedAt: number | null;
  createdAt: number;
  createdBy: string;
};

export type InviteCreated = {
  invite: Invite;
  secret: string;
  code: string;
};

export type InvitePreview = {
  board: {
    id: string;
    title: string;
  };
  invite: Invite;
};
