import { http, HttpResponse } from "msw";
import { sessionMock } from "./mocks";

export function sessionHandler(session: { userId: string } = sessionMock()) {
  return http.post("/api/session", () => HttpResponse.json(session));
}
