import { describe, expect, it } from "vite-plus/test";
import { buildInviteJoinPath, parseInviteInput } from "./invite-links";

const BOARD_ID = "11111111-1111-4111-8111-111111111111";
const SECRET = "abc_DEF-123";

describe("invite links", () => {
  it("builds and parses join paths, full URLs, and codes", () => {
    const path = buildInviteJoinPath(BOARD_ID, SECRET);
    expect(path).toBe(`/join/${BOARD_ID}/${SECRET}`);

    expect(parseInviteInput(path)).toEqual({ boardId: BOARD_ID, secret: SECRET });
    expect(parseInviteInput(`https://example.com${path}`)).toEqual({
      boardId: BOARD_ID,
      secret: SECRET,
    });
    expect(parseInviteInput(`${BOARD_ID}.${SECRET}`)).toEqual({
      boardId: BOARD_ID,
      secret: SECRET,
    });
  });

  it("rejects malformed codes and links", () => {
    expect(parseInviteInput("")).toBeNull();
    expect(parseInviteInput("not-a-board")).toBeNull();
    expect(parseInviteInput(`/join/not-a-uuid/${SECRET}`)).toBeNull();
    expect(parseInviteInput(`${BOARD_ID}.`)).toBeNull();
    expect(parseInviteInput("https://example.com/other")).toBeNull();
  });
});
