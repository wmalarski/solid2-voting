import { DomainError } from "../../../integrations/errors";
import { parseOrThrow } from "../../../integrations/validation";
import {
  isRecord,
  jsonOk,
  methodNotAllowed,
  notFound,
  readJsonBody,
  resultErrorResponse,
} from "../../../worker/http";
import { parseBoardId } from "../../boards/contract";
import type { BoardStub } from "../../boards/worker/board-stub";
import { syncDirectoryForUser } from "../../directory/worker/directory-sync";
import { createInviteCommandSchema, joinWithInviteCommandSchema } from "../contract";

async function handleInvitePreview(
  request: Request,
  board: BoardStub,
  token: string,
): Promise<Response> {
  if (request.method !== "GET") {
    return methodNotAllowed("GET");
  }
  const result = await board.previewInvite(token);
  if (!result.ok) {
    return resultErrorResponse(result.error);
  }
  return jsonOk(result.value);
}

async function handleInviteJoin(
  request: Request,
  userId: string,
  ctx: ExecutionContext,
  board: BoardStub,
  token: string,
): Promise<Response> {
  if (request.method !== "POST") {
    return methodNotAllowed("POST");
  }
  const body = await readJsonBody(request);
  if (!isRecord(body)) {
    throw new DomainError("bad_request", "Request body must be an object");
  }
  const input = parseOrThrow(joinWithInviteCommandSchema, {
    name: body.name,
    secret: token,
  });
  const result = await board.joinWithInvite(userId, input);
  if (!result.ok) {
    return resultErrorResponse(result.error);
  }
  await syncDirectoryForUser(ctx, userId, result.value.board);
  return jsonOk(result.value);
}

export async function handleInviteRoute(
  request: Request,
  userId: string,
  ctx: ExecutionContext,
  parts: string[],
): Promise<Response> {
  const board = ctx.exports.Board.getByName(parseBoardId(parts[2] ?? ""));

  if (parts.length === 4) {
    return handleInvitePreview(request, board, parts[3] ?? "");
  }
  if (parts.length === 5 && parts[4] === "join") {
    return handleInviteJoin(request, userId, ctx, board, parts[3] ?? "");
  }
  return notFound();
}

export async function handleBoardInvites(
  request: Request,
  userId: string,
  board: BoardStub,
): Promise<Response> {
  if (request.method === "GET") {
    const result = await board.listInvites(userId);
    if (!result.ok) {
      return resultErrorResponse(result.error);
    }
    return jsonOk({ invites: result.value });
  }
  if (request.method === "POST") {
    const input = parseOrThrow(createInviteCommandSchema, await readJsonBody(request));
    const result = await board.createInvite(userId, input);
    if (!result.ok) {
      return resultErrorResponse(result.error);
    }
    return jsonOk(result.value, { status: 201 });
  }
  return methodNotAllowed("GET, POST");
}

export async function handleBoardInviteRevoke(
  request: Request,
  userId: string,
  board: BoardStub,
  inviteId: string,
): Promise<Response> {
  if (request.method !== "DELETE") {
    return methodNotAllowed("DELETE");
  }
  const result = await board.revokeInvite(userId, { inviteId });
  if (!result.ok) {
    return resultErrorResponse(result.error);
  }
  return jsonOk({ invite: result.value });
}
