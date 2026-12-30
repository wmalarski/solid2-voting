import { idSchema, parseOrThrow } from "../../integrations/validation";
import type { Participant } from "../participants/participant";
import type { Task } from "../tasks/task";
import type { Vote } from "../votes/vote";

export type Board = {
  id: string;
  title: string;
  ownerId: string;
  activeTaskId: string | null;
  version: number;
  createdAt: number;
};

export type BoardSummary = {
  id: string;
  title: string;
  ownerId: string;
  createdAt: number;
};

export type BoardSnapshot = {
  board: Board;
  tasks: Task[];
  participants: Participant[];
  votes: Vote[];
  version: number;
};

export function toBoardSummary(board: Board): BoardSummary {
  return {
    id: board.id,
    title: board.title,
    ownerId: board.ownerId,
    createdAt: board.createdAt,
  };
}

export function parseBoardId(value: string): string {
  return parseOrThrow(idSchema, value);
}
