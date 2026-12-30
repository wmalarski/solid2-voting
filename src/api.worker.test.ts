import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";

describe("/api/ping", () => {
  it("serves ping through the Worker", async () => {
    const response = await exports.default.fetch(new Request("http://example.com/api/ping"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      board: { ok: true, name: "Board" },
      directory: { ok: true, name: "Directory" },
    });
  });

  it("exposes typed Durable Object namespaces", async () => {
    const board = exports.Board.get(exports.Board.idFromName("direct-ping"));
    await expect(board.ping()).resolves.toEqual({ ok: true, name: "Board" });

    const directory = exports.Directory.get(exports.Directory.idFromName("direct-ping"));
    await expect(directory.ping()).resolves.toEqual({ ok: true, name: "Directory" });
  });
});
