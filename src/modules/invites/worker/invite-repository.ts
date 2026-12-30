import type { Invite } from "../contract";

type InviteRow = {
  id: string;
  valid_to: number | null;
  max_uses: number | null;
  uses: number;
  revoked_at: number | null;
  created_at: number;
  created_by: string;
};

function mapInvite(row: InviteRow): Invite {
  return {
    id: row.id,
    validTo: row.valid_to,
    maxUses: row.max_uses,
    uses: row.uses,
    revokedAt: row.revoked_at,
    createdAt: row.created_at,
    createdBy: row.created_by,
  };
}

export function insertInvite(sql: SqlStorage, invite: Invite, hash: string): void {
  sql.exec(
    `INSERT INTO invites (id, hash, valid_to, max_uses, uses, revoked_at, created_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    invite.id,
    hash,
    invite.validTo,
    invite.maxUses,
    invite.uses,
    invite.revokedAt,
    invite.createdAt,
    invite.createdBy,
  );
}

export function getInviteByHash(sql: SqlStorage, hash: string): Invite | null {
  const row = sql.exec<InviteRow>("SELECT * FROM invites WHERE hash = ?", hash).toArray()[0];
  return row ? mapInvite(row) : null;
}

export function getInviteById(sql: SqlStorage, id: string): Invite | null {
  const row = sql.exec<InviteRow>("SELECT * FROM invites WHERE id = ?", id).toArray()[0];
  return row ? mapInvite(row) : null;
}

export function incrementInviteUses(sql: SqlStorage, id: string): void {
  sql.exec("UPDATE invites SET uses = uses + 1 WHERE id = ?", id);
}

export function revokeInvite(sql: SqlStorage, id: string, revokedAt: number): void {
  sql.exec("UPDATE invites SET revoked_at = ? WHERE id = ?", revokedAt, id);
}

export function listInvites(sql: SqlStorage): Invite[] {
  return sql
    .exec<InviteRow>("SELECT * FROM invites ORDER BY created_at DESC, id ASC")
    .toArray()
    .map(mapInvite);
}

export function deleteAllInvites(sql: SqlStorage): void {
  sql.exec("DELETE FROM invites");
}
