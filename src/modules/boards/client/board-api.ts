import * as v from "valibot";
import { apiRequest, apiRequestVoid } from "~/integrations/api-client";
import {
  boardSnapshotSchema,
  boardSummarySchema,
  type BoardAction,
  type BoardSnapshot,
  type BoardSummary,
  type CreateBoardCommand,
  type RenameBoardCommand,
} from "../contract";

const boardsResponseSchema = v.object({
  boards: v.array(boardSummarySchema),
});

const createBoardResponseSchema = v.object({
  boardId: v.string(),
  snapshot: boardSnapshotSchema,
});

export async function fetchBoards(signal?: AbortSignal): Promise<BoardSummary[]> {
  const result = await apiRequest("/api/boards", boardsResponseSchema, { signal });
  return result.boards;
}

export function createBoardRequest(
  input: CreateBoardCommand,
): Promise<{ boardId: string; snapshot: BoardSnapshot }> {
  return apiRequest("/api/boards", createBoardResponseSchema, { method: "POST", body: input });
}

export function fetchBoard(boardId: string, signal?: AbortSignal): Promise<BoardSnapshot> {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}`, boardSnapshotSchema, { signal });
}

export function renameBoardRequest(
  boardId: string,
  input: RenameBoardCommand,
): Promise<BoardSnapshot> {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}`, boardSnapshotSchema, {
    method: "PATCH",
    body: input,
  });
}

export async function deleteBoardRequest(boardId: string): Promise<void> {
  await apiRequestVoid(`/api/boards/${encodeURIComponent(boardId)}`, { method: "DELETE" });
}

export function performBoardAction(boardId: string, action: BoardAction): Promise<BoardSnapshot> {
  return apiRequest(`/api/boards/${encodeURIComponent(boardId)}/actions`, boardSnapshotSchema, {
    method: "POST",
    body: action,
  });
}
