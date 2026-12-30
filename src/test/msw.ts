import { http } from "msw";
import { setupWorker } from "msw/browser";

export type MockRequest = {
  url: string;
  method: string;
  body: unknown;
};

const API_PATH = /\/api(?:\/|$)/;

export const worker = setupWorker();

export function mockApi(handler: (request: MockRequest) => Response | Promise<Response>) {
  const requests: MockRequest[] = [];
  worker.use(
    http.all(API_PATH, async ({ request }) => {
      const url = new URL(request.url);
      const method = request.method;
      const body =
        method === "GET" || method === "HEAD"
          ? undefined
          : await request
              .clone()
              .json()
              .catch(() => undefined);
      const mockRequest = { url: url.pathname + url.search, method, body };
      requests.push(mockRequest);
      return handler(mockRequest);
    }),
  );
  return { requests };
}
