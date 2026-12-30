import type { BoardSummary } from "../../boards/contract";

export function directoryBoardsMock(boards: BoardSummary[] = []): { boards: BoardSummary[] } {
  return { boards };
}
