import type { DomainErrorCode } from "../../integrations/errors";
import { parseOrThrow } from "../../integrations/validation";
import {
  jsonOk,
  methodNotAllowed,
  notFound,
  readJsonBody,
  resultErrorResponse,
} from "../../worker/http";
import {
  listUserBoards,
  removeDirectoryBoard,
  syncDirectoryForUser,
} from "../directory/directory-sync";
import { handleBoardInviteRevoke, handleBoardInvites } from "../invites/invite-api";
import type { BoardAction } from "./board-commands";
import {
  boardActionSchema,
  createBoardCommandSchema,
  renameBoardCommandSchema,
} from "./board-commands";
import type { BoardStub } from "./board-stub";
import { parseBoardId, type BoardSnapshot } from "./board-types";

function snapshotResponse(
  result:
    | { ok: true; value: BoardSnapshot }
    | { ok: false; error: { code: DomainErrorCode; message: string } },
): Response {
  if (!result.ok) {
    return resultErrorResponse(result.error);
  }
  return jsonOk(result.value);
}

async function handleBoardResource(
  request: Request,
  userId: string,
  ctx: ExecutionContext,
  board: BoardStub,
): Promise<Response> {
  if (request.method === "GET") {
    const result = await board.getSnapshot(userId);
    if (!result.ok) {
      return resultErrorResponse(result.error);
    }
    ctx.waitUntil(syncDirectoryForUser(ctx, userId, result.value.board));
    return jsonOk(result.value);
  }
  if (request.method === "PATCH") {
    const input = parseOrThrow(renameBoardCommandSchema, await readJsonBody(request));
    const result = await board.renameBoard(userId, input);
    if (!result.ok) {
      return resultErrorResponse(result.error);
    }
    await syncDirectoryForUser(ctx, userId, result.value.board);
    return jsonOk(result.value);
  }
  if (request.method === "DELETE") {
    const result = await board.deleteBoard(userId);
    if (!result.ok) {
      return resultErrorResponse(result.error);
    }
    await removeDirectoryBoard(ctx, result.value.boardId);
    return new Response(null, { status: 204 });
  }
  return methodNotAllowed("GET, PATCH, DELETE");
}

async function handleBoardActions(
  request: Request,
  userId: string,
  board: BoardStub,
): Promise<Response> {
  if (request.method !== "POST") {
    return methodNotAllowed("POST");
  }
  const action = parseOrThrow(boardActionSchema, await readJsonBody(request));
  const result = await board.performAction(userId, action satisfies BoardAction);
  return snapshotResponse(result);
}

async function handleBoardWebSocket(
  request: Request,
  userId: string,
  board: BoardStub,
): Promise<Response> {
  if (request.method !== "GET") {
    return methodNotAllowed("GET");
  }
  const headers = new Headers(request.headers);
  headers.delete("x-verified-user-id");
  headers.set("x-verified-user-id", userId);
  const doRequest = new Request(request, { headers });
  return board.fetch(doRequest);
}

export async function handleBoardsCollection(
  request: Request,
  userId: string,
  ctx: ExecutionContext,
): Promise<Response> {
  if (request.method === "GET") {
    const boards = await listUserBoards(ctx, userId);
    return jsonOk({ boards });
  }
  if (request.method === "POST") {
    const input = parseOrThrow(createBoardCommandSchema, await readJsonBody(request));
    const boardId = crypto.randomUUID();
    const board = ctx.exports.Board.getByName(boardId);
    const result = await board.createBoard(boardId, userId, input);
    if (!result.ok) {
      return resultErrorResponse(result.error);
    }
    await syncDirectoryForUser(ctx, userId, result.value.board);
    return jsonOk({ boardId, snapshot: result.value }, { status: 201 });
  }
  return methodNotAllowed("GET, POST");
}

export async function handleBoardRoute(
  request: Request,
  userId: string,
  ctx: ExecutionContext,
  parts: string[],
): Promise<Response> {
  const board = ctx.exports.Board.getByName(parseBoardId(parts[2] ?? ""));
  const subresource = parts[3];

  if (parts.length === 3) {
    return handleBoardResource(request, userId, ctx, board);
  }
  if (parts.length === 4 && subresource === "actions") {
    return handleBoardActions(request, userId, board);
  }
  if (parts.length === 4 && subresource === "invites") {
    return handleBoardInvites(request, userId, board);
  }
  if (parts.length === 5 && subresource === "invites" && parts[4]) {
    return handleBoardInviteRevoke(request, userId, board, parts[4]);
  }
  if (parts.length === 4 && subresource === "ws") {
    return handleBoardWebSocket(request, userId, board);
  }
  return notFound();
}
