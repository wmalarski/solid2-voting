import type { Participant } from "./participant";

type ParticipantRow = {
  id: string;
  user_id: string;
  name: string;
  last_active: number;
};

function mapParticipant(row: ParticipantRow): Participant {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    lastActive: row.last_active,
    online: false,
  };
}

export function listParticipants(sql: SqlStorage): Participant[] {
  return sql
    .exec<ParticipantRow>("SELECT * FROM participants ORDER BY last_active DESC, id ASC")
    .toArray()
    .map(mapParticipant);
}

export function getParticipantByUserId(sql: SqlStorage, userId: string): Participant | null {
  const row = sql
    .exec<ParticipantRow>("SELECT * FROM participants WHERE user_id = ?", userId)
    .toArray()[0];
  return row ? mapParticipant(row) : null;
}

export function getParticipantById(sql: SqlStorage, id: string): Participant | null {
  const row = sql.exec<ParticipantRow>("SELECT * FROM participants WHERE id = ?", id).toArray()[0];
  return row ? mapParticipant(row) : null;
}

export function insertParticipant(sql: SqlStorage, participant: Participant): void {
  sql.exec(
    `INSERT INTO participants (id, user_id, name, last_active)
     VALUES (?, ?, ?, ?)`,
    participant.id,
    participant.userId,
    participant.name,
    participant.lastActive,
  );
}

export function updateParticipantLastActive(sql: SqlStorage, id: string, lastActive: number): void {
  sql.exec("UPDATE participants SET last_active = ? WHERE id = ?", lastActive, id);
}

export function deleteAllParticipants(sql: SqlStorage): void {
  sql.exec("DELETE FROM participants");
}
