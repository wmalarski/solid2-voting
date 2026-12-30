export type DomainErrorCode =
  | "bad_request"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "invite_invalid";

type DomainErrorPayload = {
  code: DomainErrorCode;
  message: string;
};

export class DomainError extends Error {
  readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = "DomainError";
    this.code = code;
  }
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: DomainErrorPayload };

export function runResult<T>(operation: () => Promise<T> | T): Promise<Result<T>> {
  return Promise.resolve()
    .then(operation)
    .then(
      (value): Result<T> => ({ ok: true, value }),
      (error: unknown): Result<T> => {
        if (error instanceof DomainError) {
          return { ok: false, error: { code: error.code, message: error.message } };
        }
        throw error;
      },
    );
}

export function statusForErrorCode(code: DomainErrorCode): number {
  switch (code) {
    case "bad_request":
      return 400;
    case "unauthorized":
      return 401;
    case "forbidden":
      return 403;
    case "not_found":
      return 404;
    case "conflict":
      return 409;
    case "invite_invalid":
      return 403;
  }
}
