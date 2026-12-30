import type { Vote } from "../contract";

type VoteRow = {
  id: string;
  task_id: string;
  participant_id: string;
  vote: number;
};

function mapVote(row: VoteRow): Vote {
  return {
    id: row.id,
    taskId: row.task_id,
    participantId: row.participant_id,
    vote: row.vote,
  };
}

export function listVotes(sql: SqlStorage): Vote[] {
  return sql
    .exec<VoteRow>("SELECT * FROM votes ORDER BY task_id ASC, participant_id ASC")
    .toArray()
    .map(mapVote);
}

export function upsertVote(
  sql: SqlStorage,
  id: string,
  taskId: string,
  participantId: string,
  value: number,
): void {
  sql.exec(
    `INSERT INTO votes (id, task_id, participant_id, vote)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(task_id, participant_id) DO UPDATE SET vote = excluded.vote`,
    id,
    taskId,
    participantId,
    value,
  );
}

export function deleteVotesForTask(sql: SqlStorage, taskId: string): void {
  sql.exec("DELETE FROM votes WHERE task_id = ?", taskId);
}

export function deleteAllVotes(sql: SqlStorage): void {
  sql.exec("DELETE FROM votes");
}
