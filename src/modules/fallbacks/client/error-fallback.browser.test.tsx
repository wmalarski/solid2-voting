import type { JSX } from "@solidjs/web";
import { Errored } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  captureScenario,
  expectAccessible,
  findButton,
  mountComponent,
} from "~/test/browser-support";
import { ErrorFallback } from "./error-fallback";

let attempts = 0;

function Flaky(): JSX.Element {
  attempts += 1;
  if (attempts === 1) {
    throw new Error("boom");
  }
  return <p>Recovered</p>;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ErrorFallback", () => {
  it("shows the error message and recovers when reload is clicked", async () => {
    attempts = 0;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    await captureScenario("error-fallback", "error and reload", async () => {
      const mounted = mountComponent(() => (
        <Errored fallback={ErrorFallback}>
          <Flaky />
        </Errored>
      ));
      try {
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Error");
          expect(mounted.container.textContent).toContain("Something went wrong: boom");
        });
        expect(consoleError).toHaveBeenCalledWith("ERROR", expect.any(Error));
        await expectAccessible(mounted.container);

        findButton(mounted.container, "Reload").click();
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain("Recovered");
        });
        expect(mounted.container.textContent).not.toContain("Something went wrong");
        expect(attempts).toBe(2);
      } finally {
        mounted.dispose();
      }
    });
  });
});
