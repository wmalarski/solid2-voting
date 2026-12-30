import { DomainError, statusForErrorCode, type DomainErrorCode } from "../integrations/errors";

type JsonObject = Record<string, unknown>;

export function jsonOk<T>(value: T, init?: ResponseInit): Response {
  return Response.json(value, init);
}

export function jsonError(
  code: string,
  message: string,
  status: number,
  headers?: HeadersInit,
): Response {
  return Response.json({ error: { code, message } }, { status, headers });
}

export function methodNotAllowed(allowed: string): Response {
  return jsonError("method_not_allowed", "Method not allowed", 405, { Allow: allowed });
}

export function notFound(): Response {
  return jsonError("not_found", "Not found", 404);
}

export async function readJsonBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.trim().length === 0) {
    throw new DomainError("bad_request", "Request body is required");
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new DomainError("bad_request", "Request body must be valid JSON");
  }
}

export function isRecord(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function resultErrorResponse(error: { code: DomainErrorCode; message: string }): Response {
  return jsonError(error.code, error.message, statusForErrorCode(error.code));
}
