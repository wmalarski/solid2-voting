import * as v from "valibot";
import { m } from "~/paraglide/messages.js";

type ApiRequestOptions = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
};

type ApiErrorPayload = {
  code: string;
  message: string;
};

type ApiResponse = {
  status: number;
  payload: unknown;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseErrorPayload(payload: unknown): ApiErrorPayload | null {
  if (!isRecord(payload) || !isRecord(payload.error)) {
    return null;
  }
  const { code, message } = payload.error;
  if (typeof code !== "string" || typeof message !== "string") {
    return null;
  }
  return { code, message };
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

async function sendApiRequest(path: string, options: ApiRequestOptions = {}): Promise<ApiResponse> {
  const headers = new Headers();
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers,
      body,
      signal: options.signal,
      credentials: "same-origin",
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    throw new ApiError(0, "network_error", m.error_network());
  }

  if (response.status === 204) {
    return { status: response.status, payload: undefined };
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text.length > 0) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const error = parseErrorPayload(payload);
    throw new ApiError(
      response.status,
      error?.code ?? "http_error",
      error?.message ?? m.error_request_failed({ status: response.status }),
    );
  }

  return { status: response.status, payload };
}

export async function apiRequest<TSchema extends v.GenericSchema>(
  path: string,
  schema: TSchema,
  options: ApiRequestOptions = {},
): Promise<v.InferOutput<TSchema>> {
  const { status, payload } = await sendApiRequest(path, options);
  const parsed = v.safeParse(schema, payload);
  if (!parsed.success) {
    throw new ApiError(status, "invalid_response", m.error_invalid_response());
  }
  return parsed.output;
}

export async function apiRequestVoid(path: string, options: ApiRequestOptions = {}): Promise<void> {
  await sendApiRequest(path, options);
}
