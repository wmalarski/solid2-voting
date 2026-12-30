import handler from "virtual:solid-ssr-handler";
import { Board } from "./durable-objects/board";
import { Directory } from "./durable-objects/directory";

export { Board, Directory };

export default {
  async fetch(request, _env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/ping") {
      if (request.method !== "GET") {
        return new Response("Method Not Allowed", {
          status: 405,
          headers: { Allow: "GET" },
        });
      }

      const board = ctx.exports.Board.getByName("ping");
      const directory = ctx.exports.Directory.getByName("ping");
      const [boardPing, directoryPing] = await Promise.all([board.ping(), directory.ping()]);
      return Response.json({
        ok: boardPing.ok && directoryPing.ok,
        board: boardPing,
        directory: directoryPing,
      });
    }

    return handler.fetch(request);
  },
} satisfies ExportedHandler<Env>;
