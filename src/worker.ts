// The production Worker entry is the virtual SSR handler configured in
// cloudflare.config.ts. The Workers Vitest runner needs a real module path
// for its main entry, so tests load the same handler through this file.
import handler from "virtual:solid-ssr-handler";

export default handler;
