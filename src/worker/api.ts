import { DomainError, statusForErrorCode } from "../integrations/errors";
import { handleBoardRoute, handleBoardsCollection } from "../modules/boards/worker/board-api";
import { handleInviteRoute } from "../modules/invites/worker/invite-api";
import { jsonError, jsonOk, methodNotAllowed, notFound } from "./http";
import {
  createSessionCookie,
  getSessionSecret,
  newSessionUserId,
  readSessionUserId,
} from "./session";

function assertSameOrigin(request: Request, url: URL): void {
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    throw new DomainError("forbidden", "Cross-site request rejected");
  }
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) {
    throw new DomainError("forbidden", "Cross-origin request rejected");
  }
}

function assertRequestAllowed(request: Request, url: URL): void {
  const isWebSocketUpgrade = request.headers.get("Upgrade")?.toLowerCase() === "websocket";
  if ((request.method !== "GET" && request.method !== "HEAD") || isWebSocketUpgrade) {
    assertSameOrigin(request, url);
  }
}

function decodePathParts(pathname: string): string[] {
  try {
    return pathname
      .split("/")
      .filter((part) => part.length > 0)
      .map((part) => decodeURIComponent(part));
  } catch {
    throw new DomainError("bad_request", "Invalid URL path");
  }
}

async function handlePing(request: Request, ctx: ExecutionContext): Promise<Response> {
  if (request.method !== "GET") {
    return methodNotAllowed("GET");
  }
  const board = ctx.exports.Board.getByName("ping");
  const directory = ctx.exports.Directory.getByName("ping");
  const [boardPing, directoryPing] = await Promise.all([board.ping(), directory.ping()]);
  return jsonOk({
    ok: boardPing.ok && directoryPing.ok,
    board: boardPing,
    directory: directoryPing,
  });
}

async function handleSession(request: Request, secret: string): Promise<Response> {
  if (request.method !== "POST") {
    return methodNotAllowed("POST");
  }
  const existingUserId = await readSessionUserId(request, secret);
  const userId = existingUserId ?? newSessionUserId();
  const cookie = await createSessionCookie(userId, secret);
  return jsonOk({ userId }, { headers: { "Set-Cookie": cookie } });
}

async function dispatchApiRequest(
  request: Request,
  ctx: ExecutionContext,
  userId: string,
  parts: string[],
): Promise<Response> {
  if (parts.length === 2 && parts[1] === "boards") {
    return await handleBoardsCollection(request, userId, ctx);
  }

  if (parts[1] === "invites" && parts[2] && parts[3]) {
    return await handleInviteRoute(request, userId, ctx, parts);
  }

  if (parts[1] === "boards" && parts[2]) {
    return await handleBoardRoute(request, userId, ctx, parts);
  }

  return notFound();
}

export async function handleApiRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const url = new URL(request.url);
  const parts = decodePathParts(url.pathname);

  try {
    assertRequestAllowed(request, url);

    if (parts.length === 2 && parts[1] === "ping") {
      return await handlePing(request, ctx);
    }

    const secret = getSessionSecret(env);

    if (parts.length === 2 && parts[1] === "session") {
      return await handleSession(request, secret);
    }

    if (parts[0] !== "api") {
      return notFound();
    }

    const userId = await readSessionUserId(request, secret);
    if (!userId) {
      return jsonError("unauthorized", "Session required", 401);
    }

    return await dispatchApiRequest(request, ctx, userId, parts);
  } catch (error) {
    if (error instanceof DomainError) {
      return jsonError(error.code, error.message, statusForErrorCode(error.code));
    }
    console.error(
      JSON.stringify({
        message: "unhandled api error",
        path: url.pathname,
        method: request.method,
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    return jsonError("internal_error", "Internal server error", 500);
  }
}
