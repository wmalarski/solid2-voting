import { http, HttpResponse } from "msw";
import { useContext } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { m } from "~/paraglide/messages.js";
import { SessionContext, SessionProvider } from "./session-context";
import { USER_ID, sessionMock } from "~/modules/session/tests/mocks";
import {
  captureScenario,
  expectAccessible,
  findButton,
  mountComponent,
} from "~/test/browser-support";
import { worker } from "~/test/msw";

function SessionChild() {
  const userId = useContext(SessionContext);

  return <p>Signed in as {userId()}</p>;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("SessionProvider", () => {
  it("shows loading, surfaces session errors, and retries", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    let attempts = 0;
    let resolveFirst: (response: Response) => void = () => {};
    const firstResponse = new Promise<Response>((resolve) => {
      resolveFirst = resolve;
    });
    worker.use(
      http.post("/api/session", async () => {
        attempts += 1;
        if (attempts === 1) {
          return firstResponse;
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
        return HttpResponse.json(sessionMock({ userId: USER_ID }));
      }),
    );

    await captureScenario("session-provider", "error and retry", async () => {
      const mounted = mountComponent(() => (
        <SessionProvider>
          <SessionChild />
        </SessionProvider>
      ));
      try {
        await vi.waitFor(() => {
          expect(mounted.container.querySelector("output")?.textContent).toContain(
            m.common_loading(),
          );
        });
        await new Promise((resolve) => setTimeout(resolve, 200));

        resolveFirst(
          HttpResponse.json(
            { error: { code: "internal_error", message: "Session unavailable" } },
            { status: 503 },
          ),
        );
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain(m.error_title());
          expect(mounted.container.textContent).toContain(
            m.error_description({ message: "Session unavailable" }),
          );
        });
        expect(consoleError).toHaveBeenCalledWith("ERROR", expect.any(Error));
        await expectAccessible(mounted.container);

        findButton(mounted.container, m.error_reload()).click();
        await vi.waitFor(() => {
          expect(mounted.container.textContent).toContain(`Signed in as ${USER_ID}`);
        });
        expect(attempts).toBe(2);
        expect(mounted.container.textContent).not.toContain(m.error_title());
      } finally {
        mounted.dispose();
      }
    });
  });
});
