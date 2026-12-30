import handler from "virtual:solid-ssr-handler";
import { Board } from "../modules/boards/worker/board";
import { Directory } from "../modules/directory/worker/directory";
import { handleApiRequest } from "./api";

export { Board, Directory };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return handleApiRequest(request, env, ctx);
    }

    return handler.fetch(request);
  },
} satisfies ExportedHandler<Env>;
