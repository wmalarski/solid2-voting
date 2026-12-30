import { BOARD_ID_PATTERN } from "~/modules/boards/contract";

const JOIN_PATH_PATTERN = /^\/join\/([^/]+)\/([^/]+)\/?$/;
const HTTP_URL_PATTERN = /^https?:\/\//i;

export type InviteTarget = {
  boardId: string;
  secret: string;
};

export function buildInviteJoinPath(boardId: string, secret: string): string {
  return `/join/${encodeURIComponent(boardId)}/${encodeURIComponent(secret)}`;
}

function decodePathPart(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function parseInviteInput(input: string): InviteTarget | null {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return null;
  }

  let path = trimmed;
  if (HTTP_URL_PATTERN.test(trimmed)) {
    try {
      path = new URL(trimmed).pathname;
    } catch {
      return null;
    }
  }

  const joinMatch = JOIN_PATH_PATTERN.exec(path);
  if (joinMatch) {
    const boardId = decodePathPart(joinMatch[1] ?? "");
    const secret = decodePathPart(joinMatch[2] ?? "");
    if (boardId && secret && BOARD_ID_PATTERN.test(boardId)) {
      return { boardId, secret };
    }
    return null;
  }

  const separator = trimmed.indexOf(".");
  if (separator === -1) {
    return null;
  }
  const boardId = trimmed.slice(0, separator);
  const secret = trimmed.slice(separator + 1);
  if (!BOARD_ID_PATTERN.test(boardId) || secret.length === 0) {
    return null;
  }
  return { boardId, secret };
}
