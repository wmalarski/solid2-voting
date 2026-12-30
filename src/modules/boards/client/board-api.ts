import { apiRequest } from "~/integrations/api-client";
import type {
  BoardAction,
  BoardSnapshot,
  BoardSummary,
  CreateBoardCommand,
  RenameBoardCommand,
} from "../contract";

export async function fetchBoards(): Promise<BoardSummary[]> {
  const result = await apiRequest<{ boards: BoardSummary[] }>("/api/boards");
  return result.boards;
}

export function createBoardRequest(
  input: CreateBoardCommand,
): Promise<{ boardId: string; snapshot: BoardSnapshot }> {
  return apiRequest("/api/boards", { method: "POST", body: input });
}

export function fetchBoard(boardId: string, signal?: AbortSignal): Promise<BoardSnapshot> {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}`, { signal });
}

export function renameBoardRequest(
  boardId: string,
  input: RenameBoardCommand,
): Promise<BoardSnapshot> {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}`, {
    method: "PATCH",
    body: input,
  });
}

export async function deleteBoardRequest(boardId: string): Promise<void> {
  await apiRequest<void>(`/api/boards/${encodeURIComponent(boardId)}`, { method: "DELETE" });
}

export function performBoardAction(boardId: string, action: BoardAction): Promise<BoardSnapshot> {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}/actions`, {
    method: "POST",
    body: action,
  });
}
