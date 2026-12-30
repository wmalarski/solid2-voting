import { http, HttpResponse } from "msw";
import { setupWorker } from "msw/browser";
import { boardListHandler } from "~/modules/boards/tests/handlers";
import { boardInvitesHandler } from "~/modules/invites/tests/handlers";
import { sessionHandler } from "~/modules/session/tests/handlers";

const API_PATH = /\/api(?:\/|$)/;

const defaultHandlers = [
  sessionHandler(),
  boardListHandler(),
  boardInvitesHandler(),
  http.all(API_PATH, () =>
    HttpResponse.json(
      { error: { code: "not_found", message: "Unhandled test API request" } },
      { status: 404 },
    ),
  ),
];

export const worker = setupWorker(...defaultHandlers);
