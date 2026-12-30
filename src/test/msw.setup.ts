import { NetworkReadyState } from "msw/experimental";
import { afterAll, afterEach, beforeAll } from "vite-plus/test";
import { worker } from "./msw";

beforeAll(async () => {
  if (worker.readyState === NetworkReadyState.DISABLED) {
    await worker.start({ quiet: true, onUnhandledFrame: "bypass" });
  }
});

afterEach(() => {
  worker.resetHandlers();
});

afterAll(async () => {
  if (worker.readyState === NetworkReadyState.ENABLED) {
    await worker.stop();
  }
});
