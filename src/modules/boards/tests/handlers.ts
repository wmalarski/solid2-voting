import { http, HttpResponse, ws } from "msw";
import { directoryBoardsMock } from "../../directory/tests/mocks";
import type {
  BoardAction,
  BoardSnapshot,
  BoardSummary,
  CreateBoardCommand,
  RenameBoardCommand,
} from "../contract";
import { BOARD_ID, boardSnapshotMock } from "./mocks";

export function boardListHandler(boards: BoardSummary[] = []) {
  return http.get("/api/boards", () => HttpResponse.json(directoryBoardsMock(boards)));
}

export function createBoardHandler(
  result: { boardId: string; snapshot: BoardSnapshot } = {
    boardId: BOARD_ID,
    snapshot: boardSnapshotMock(),
  },
  onRequest?: (input: CreateBoardCommand) => void,
) {
  return http.post("/api/boards", async ({ request }) => {
    onRequest?.((await request.json()) as CreateBoardCommand);
    return HttpResponse.json(result, { status: 201 });
  });
}

export function getBoardHandler(snapshot: BoardSnapshot = boardSnapshotMock()) {
  return http.get(`/api/boards/${snapshot.board.id}`, () => HttpResponse.json(snapshot));
}

export function renameBoardHandler(
  snapshot: BoardSnapshot = boardSnapshotMock(),
  onRequest?: (input: RenameBoardCommand) => void,
) {
  return http.patch(`/api/boards/${snapshot.board.id}`, async ({ request }) => {
    onRequest?.((await request.json()) as RenameBoardCommand);
    return HttpResponse.json(snapshot);
  });
}

export function boardActionsHandler(
  boardId: string,
  resolve: (action: BoardAction) => Response | Promise<Response>,
) {
  return http.post(`/api/boards/${boardId}/actions`, async ({ request }) => {
    const action = (await request.json()) as BoardAction;
    return resolve(action);
  });
}

type BoardSocketConnection = {
  send: (payload: unknown) => void;
  close: () => void;
};

const BOARD_SOCKET_PATH = /\/api\/boards\/[^/]+\/ws$/;

export function boardSocketHandler(
  onConnection: (connection: BoardSocketConnection) => void = () => {},
) {
  return ws.link(BOARD_SOCKET_PATH).addEventListener("connection", ({ client }) => {
    onConnection({
      send: (payload) => client.send(JSON.stringify(payload)),
      close: () => client.close(1000),
    });
  });
}
