import { USER_ID } from "../../session/tests/mocks";
import type { Board, BoardSnapshot, BoardSummary } from "../contract";

export const BOARD_ID = "11111111-1111-4111-8111-111111111111";

export function boardMock(overrides: Partial<Board> = {}): Board {
  return {
    id: BOARD_ID,
    title: "Board",
    ownerId: USER_ID,
    activeTaskId: null,
    version: 1,
    createdAt: 1,
    ...overrides,
  };
}

export function boardSummaryMock(overrides: Partial<BoardSummary> = {}): BoardSummary {
  return {
    id: BOARD_ID,
    title: "Board",
    ownerId: USER_ID,
    createdAt: 1,
    ...overrides,
  };
}

type BoardSnapshotMockOverrides = Partial<Omit<BoardSnapshot, "board">> & {
  board?: Partial<Board>;
};

export function boardSnapshotMock(overrides: BoardSnapshotMockOverrides = {}): BoardSnapshot {
  const version = overrides.version ?? overrides.board?.version ?? 1;
  const board = boardMock({ ...overrides.board, version });
  return {
    board,
    tasks: overrides.tasks ?? [],
    participants: overrides.participants ?? [],
    votes: overrides.votes ?? [],
    version,
  };
}
