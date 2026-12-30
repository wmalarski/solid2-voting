import { evictDurableObject, runInDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import type { BoardSnapshot, BoardSummary } from "../modules/boards/board-types";
import type { InviteCreated } from "../modules/invites/invite";

const BASE = "http://example.com";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INVITE_HASH_PATTERN = /^[0-9a-f]{64}$/;

type Session = {
  userId: string;
  cookie: string;
};

type ApiOptions = {
  method?: string;
  cookie?: string;
  body?: unknown;
  headers?: HeadersInit;
};

type ApiErrorBody = {
  error: {
    code: string;
    message: string;
  };
};

type SnapshotMessage = {
  type: "snapshot";
  snapshot: BoardSnapshot;
};

type ServerMessage = SnapshotMessage | { type: "board_deleted"; boardId: string };

async function createSession(): Promise<Session> {
  const response = await exports.default.fetch(
    new Request(`${BASE}/api/session`, { method: "POST" }),
  );
  expect(response.status).toBe(200);
  const setCookie = response.headers.get("Set-Cookie");
  expect(setCookie).toBeTruthy();
  expect(setCookie).toContain("HttpOnly");
  expect(setCookie).toContain("Secure");
  expect(setCookie).toContain("SameSite=Lax");
  expect(setCookie).toContain("Path=/");
  expect(setCookie).toContain("Max-Age=");
  const body = (await response.json()) as { userId: string };
  expect(body.userId).toMatch(UUID_PATTERN);
  return { userId: body.userId, cookie: setCookie?.split(";")[0] ?? "" };
}

async function api(path: string, options: ApiOptions = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  if (options.cookie) {
    headers.set("Cookie", options.cookie);
  }
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
  }
  return exports.default.fetch(
    new Request(`${BASE}${path}`, {
      method: options.method ?? "GET",
      headers,
      body,
    }),
  );
}

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

async function expectApiError(
  response: Response,
  status: number,
  code: string,
): Promise<ApiErrorBody> {
  expect(response.status).toBe(status);
  const body = await readJson<ApiErrorBody>(response);
  expect(body.error.code).toBe(code);
  return body;
}

async function createBoard(
  session: Session,
  input: { title: string; username: string; tasks: string[] } = {
    title: "Sprint",
    username: "Ada",
    tasks: ["one", "two"],
  },
): Promise<{ boardId: string; snapshot: BoardSnapshot }> {
  const response = await api("/api/boards", {
    method: "POST",
    cookie: session.cookie,
    body: input,
  });
  expect(response.status).toBe(201);
  return readJson<{ boardId: string; snapshot: BoardSnapshot }>(response);
}

async function listBoards(session: Session): Promise<BoardSummary[]> {
  const response = await api("/api/boards", { cookie: session.cookie });
  expect(response.status).toBe(200);
  return (await readJson<{ boards: BoardSummary[] }>(response)).boards;
}

async function getBoard(session: Session, boardId: string): Promise<Response> {
  return api(`/api/boards/${boardId}`, { cookie: session.cookie });
}

async function getSnapshot(session: Session, boardId: string): Promise<BoardSnapshot> {
  const response = await getBoard(session, boardId);
  expect(response.status).toBe(200);
  return readJson<BoardSnapshot>(response);
}

async function performAction(
  session: Session,
  boardId: string,
  action: Record<string, unknown>,
): Promise<Response> {
  return api(`/api/boards/${boardId}/actions`, {
    method: "POST",
    cookie: session.cookie,
    body: action,
  });
}

async function performActionOk(
  session: Session,
  boardId: string,
  action: Record<string, unknown>,
): Promise<BoardSnapshot> {
  const response = await performAction(session, boardId, action);
  expect(response.status).toBe(200);
  return readJson<BoardSnapshot>(response);
}

function taskIdByText(snapshot: BoardSnapshot, text: string): string {
  const task = snapshot.tasks.find((candidate) => candidate.text === text);
  expect(task).toBeTruthy();
  return task?.id ?? "";
}

type TestWebSocket = {
  ws: WebSocket;
  nextMessage: () => Promise<ServerMessage>;
  nextSnapshot: () => Promise<BoardSnapshot>;
  close: () => void;
};

async function connectWebSocket(session: Session, boardId: string): Promise<TestWebSocket> {
  const response = await exports.default.fetch(
    new Request(`${BASE}/api/boards/${boardId}/ws`, {
      headers: { Cookie: session.cookie, Upgrade: "websocket" },
    }),
  );
  expect(response.status).toBe(101);
  const ws = response.webSocket;
  expect(ws).toBeTruthy();
  if (!ws) {
    throw new Error("Expected a WebSocket");
  }

  const queue: ServerMessage[] = [];
  let pendingResolve: ((message: ServerMessage) => void) | null = null;

  ws.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data)) as ServerMessage;
    if (pendingResolve) {
      const resolve = pendingResolve;
      pendingResolve = null;
      resolve(message);
      return;
    }
    queue.push(message);
  });

  ws.accept();

  const nextMessage = (): Promise<ServerMessage> => {
    const queued = queue.shift();
    if (queued) {
      return Promise.resolve(queued);
    }
    return new Promise<ServerMessage>((resolve, reject) => {
      const timeout = setTimeout(() => {
        pendingResolve = null;
        reject(new Error("Timed out waiting for WebSocket message"));
      }, 1000);
      pendingResolve = (message) => {
        clearTimeout(timeout);
        resolve(message);
      };
    });
  };

  return {
    ws,
    nextMessage,
    nextSnapshot: async () => {
      const message = await nextMessage();
      expect(message.type).toBe("snapshot");
      return (message as SnapshotMessage).snapshot;
    },
    close: () => {
      ws.close();
    },
  };
}

function tamperCookie(cookie: string): string {
  const separator = cookie.indexOf("=");
  const name = cookie.slice(0, separator);
  const token = cookie.slice(separator + 1);
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Unexpected session cookie format");
  }
  const signature = parts[2];
  if (!signature) {
    throw new Error("Missing signature");
  }
  parts[2] = `${signature[0] === "A" ? "B" : "A"}${signature.slice(1)}`;
  return `${name}=${parts.join(".")}`;
}

describe("/api/ping", () => {
  it("serves ping through the Worker", async () => {
    const response = await exports.default.fetch(new Request(`${BASE}/api/ping`));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      board: { ok: true, name: "Board" },
      directory: { ok: true, name: "Directory" },
    });
  });

  it("exposes typed Durable Object namespaces", async () => {
    const board = exports.Board.getByName("direct-ping");
    await expect(board.ping()).resolves.toEqual({ ok: true, name: "Board" });

    const directory = exports.Directory.getByName("direct-ping");
    await expect(directory.ping()).resolves.toEqual({ ok: true, name: "Directory" });
  });
});

describe("/api/session", () => {
  it("creates a signed session cookie and rejects tampered or missing cookies", async () => {
    const session = await createSession();

    const reuseResponse = await api("/api/session", {
      method: "POST",
      cookie: session.cookie,
    });
    expect(reuseResponse.status).toBe(200);
    const reused = await readJson<{ userId: string }>(reuseResponse);
    expect(reused.userId).toBe(session.userId);

    const tamperedCookie = tamperCookie(session.cookie);
    await expectApiError(await api("/api/boards", { cookie: tamperedCookie }), 401, "unauthorized");
    await expectApiError(await api("/api/boards"), 401, "unauthorized");

    const tamperedSessionResponse = await api("/api/session", {
      method: "POST",
      cookie: tamperedCookie,
    });
    expect(tamperedSessionResponse.status).toBe(200);
    const tamperedSession = await readJson<{ userId: string }>(tamperedSessionResponse);
    expect(tamperedSession.userId).not.toBe(session.userId);
    expect(tamperedSession.userId).toMatch(UUID_PATTERN);

    const malformedCookieResponse = await api("/api/boards", {
      cookie: "session=not-a-valid-token",
    });
    await expectApiError(malformedCookieResponse, 401, "unauthorized");
  });

  it("rejects cross-site mutating requests", async () => {
    const owner = await createSession();
    const evilOrigin = await api("/api/boards", {
      method: "POST",
      cookie: owner.cookie,
      body: { title: "Nope", username: "Ada", tasks: ["one"] },
      headers: { Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" },
    });
    await expectApiError(evilOrigin, 403, "forbidden");
    expect(await listBoards(owner)).toEqual([]);
  });
});

describe("boards and directory", () => {
  it("creates a board with seeded tasks and owner participant", async () => {
    const owner = await createSession();
    const response = await api("/api/boards", {
      method: "POST",
      cookie: owner.cookie,
      body: { title: " Sprint ", username: " Ada ", tasks: [" First ", "Second"] },
    });
    expect(response.status).toBe(201);
    const created = await readJson<{ boardId: string; snapshot: BoardSnapshot }>(response);

    expect(created.boardId).toMatch(UUID_PATTERN);
    expect(created.snapshot.version).toBe(1);
    expect(created.snapshot.board).toMatchObject({
      id: created.boardId,
      title: "Sprint",
      ownerId: owner.userId,
      activeTaskId: null,
      version: 1,
    });
    expect(created.snapshot.board.createdAt).toEqual(expect.any(Number));
    expect(created.snapshot.tasks).toHaveLength(2);
    expect(created.snapshot.tasks.map((task) => task.text)).toEqual(["First", "Second"]);
    expect(created.snapshot.tasks.map((task) => task.position)).toEqual([0, 1]);
    expect(created.snapshot.tasks.every((task) => task.status === "todo")).toBe(true);
    expect(created.snapshot.tasks.every((task) => task.estimate === null)).toBe(true);
    expect(created.snapshot.participants).toHaveLength(1);
    expect(created.snapshot.participants[0]).toMatchObject({
      userId: owner.userId,
      name: "Ada",
      online: false,
    });
    expect(created.snapshot.votes).toEqual([]);

    const boards = await listBoards(owner);
    expect(boards).toEqual([
      {
        id: created.boardId,
        title: "Sprint",
        ownerId: owner.userId,
        createdAt: created.snapshot.board.createdAt,
      },
    ]);

    const fetched = await getSnapshot(owner, created.boardId);
    expect(fetched).toEqual(created.snapshot);

    await expectApiError(
      await api("/api/boards", {
        method: "POST",
        cookie: owner.cookie,
        body: { title: "", username: "Ada", tasks: ["one"] },
      }),
      400,
      "bad_request",
    );
    await expectApiError(
      await api("/api/boards", {
        method: "POST",
        cookie: owner.cookie,
        body: { title: "Valid", username: "Ada", tasks: [] },
      }),
      400,
      "bad_request",
    );
    await expectApiError(
      await api("/api/boards", {
        method: "POST",
        cookie: owner.cookie,
        body: "{not json",
      }),
      400,
      "bad_request",
    );
    expect(await listBoards(owner)).toHaveLength(1);
  });

  it("denies unjoined users access to boards and sockets", async () => {
    const owner = await createSession();
    const { boardId, snapshot } = await createBoard(owner);
    const outsider = await createSession();

    expect(await listBoards(outsider)).toEqual([]);
    await expectApiError(await getBoard(outsider, boardId), 403, "forbidden");
    await expectApiError(
      await performAction(outsider, boardId, { type: "addTasks", texts: ["nope"] }),
      403,
      "forbidden",
    );
    await expectApiError(
      await api(`/api/boards/${boardId}`, {
        method: "PATCH",
        cookie: outsider.cookie,
        body: { title: "Hijacked" },
      }),
      403,
      "forbidden",
    );
    await expectApiError(
      await api(`/api/boards/${boardId}`, {
        method: "DELETE",
        cookie: outsider.cookie,
      }),
      403,
      "forbidden",
    );

    const socketResponse = await exports.default.fetch(
      new Request(`${BASE}/api/boards/${boardId}/ws`, {
        headers: { Cookie: outsider.cookie, Upgrade: "websocket" },
      }),
    );
    await expectApiError(socketResponse, 403, "forbidden");
    expect(socketResponse.webSocket).toBeFalsy();

    const crossSiteSocketResponse = await exports.default.fetch(
      new Request(`${BASE}/api/boards/${boardId}/ws`, {
        headers: {
          Cookie: owner.cookie,
          Upgrade: "websocket",
          Origin: "https://evil.example",
        },
      }),
    );
    await expectApiError(crossSiteSocketResponse, 403, "forbidden");
    expect(crossSiteSocketResponse.webSocket).toBeFalsy();

    const ownerSnapshot = await getSnapshot(owner, boardId);
    expect(ownerSnapshot.tasks).toHaveLength(snapshot.tasks.length);
  });
});

describe("invites", () => {
  it("joins idempotently and enforces expiry, revocation, and max uses", async () => {
    const owner = await createSession();
    const { boardId } = await createBoard(owner, {
      title: "Planning",
      username: "Ada",
      tasks: ["one"],
    });
    const bob = await createSession();
    const carol = await createSession();

    const createInviteResponse = await api(`/api/boards/${boardId}/invites`, {
      method: "POST",
      cookie: owner.cookie,
      body: { maxUses: 1, validTo: Date.now() + 60_000 },
    });
    expect(createInviteResponse.status).toBe(201);
    const createdInvite = await readJson<InviteCreated>(createInviteResponse);
    expect(createdInvite.secret.length).toBeGreaterThanOrEqual(20);
    expect(createdInvite.code).toBe(`${boardId}.${createdInvite.secret}`);
    expect(createdInvite.invite).toMatchObject({
      uses: 0,
      maxUses: 1,
      revokedAt: null,
      createdBy: owner.userId,
    });

    const invitesResponse = await api(`/api/boards/${boardId}/invites`, {
      cookie: owner.cookie,
    });
    expect(invitesResponse.status).toBe(200);
    const invitesText = await invitesResponse.text();
    expect(invitesText).not.toContain(createdInvite.secret);
    expect(JSON.parse(invitesText)).toMatchObject({
      invites: [{ id: createdInvite.invite.id, uses: 0, maxUses: 1 }],
    });

    const previewResponse = await api(`/api/invites/${boardId}/${createdInvite.secret}`, {
      cookie: bob.cookie,
    });
    expect(previewResponse.status).toBe(200);
    await expect(readJson(previewResponse)).resolves.toMatchObject({
      board: { id: boardId, title: "Planning" },
      invite: { id: createdInvite.invite.id, uses: 0 },
    });

    const wrongSecretBody = await expectApiError(
      await api(`/api/invites/${boardId}/definitely-wrong/join`, {
        method: "POST",
        cookie: bob.cookie,
        body: { name: "Bob" },
      }),
      403,
      "invite_invalid",
    );

    const joinResponse = await api(`/api/invites/${boardId}/${createdInvite.secret}/join`, {
      method: "POST",
      cookie: bob.cookie,
      body: { name: "Bob" },
    });
    expect(joinResponse.status).toBe(200);
    const joinedSnapshot = await readJson<BoardSnapshot>(joinResponse);
    expect(joinedSnapshot.participants).toHaveLength(2);
    expect(joinedSnapshot.participants.find((p) => p.userId === bob.userId)).toMatchObject({
      name: "Bob",
    });
    expect(joinedSnapshot.version).toBe(2);
    expect(await listBoards(bob)).toHaveLength(1);
    expect((await getSnapshot(bob, boardId)).participants).toHaveLength(2);

    const repeatJoinResponse = await api(`/api/invites/${boardId}/${createdInvite.secret}/join`, {
      method: "POST",
      cookie: bob.cookie,
      body: { name: "Bob again" },
    });
    expect(repeatJoinResponse.status).toBe(200);
    const repeatedSnapshot = await readJson<BoardSnapshot>(repeatJoinResponse);
    expect(repeatedSnapshot.participants).toHaveLength(2);
    expect(repeatedSnapshot.version).toBe(2);

    const exhaustedBody = await expectApiError(
      await api(`/api/invites/${boardId}/${createdInvite.secret}/join`, {
        method: "POST",
        cookie: carol.cookie,
        body: { name: "Carol" },
      }),
      403,
      "invite_invalid",
    );
    expect(exhaustedBody.error.message).toBe(wrongSecretBody.error.message);
    expect(await listBoards(carol)).toEqual([]);

    const ownerInvitesResponse = await api(`/api/boards/${boardId}/invites`, {
      cookie: owner.cookie,
    });
    const ownerInvites = await readJson<{ invites: { uses: number }[] }>(ownerInvitesResponse);
    expect(ownerInvites.invites[0]?.uses).toBe(1);

    const secondInviteResponse = await api(`/api/boards/${boardId}/invites`, {
      method: "POST",
      cookie: owner.cookie,
      body: { maxUses: 5 },
    });
    expect(secondInviteResponse.status).toBe(201);
    const secondInvite = await readJson<InviteCreated>(secondInviteResponse);

    await expectApiError(
      await api(`/api/boards/${boardId}/invites`, {
        method: "POST",
        cookie: bob.cookie,
        body: {},
      }),
      403,
      "forbidden",
    );

    const revokeResponse = await api(`/api/boards/${boardId}/invites/${secondInvite.invite.id}`, {
      method: "DELETE",
      cookie: owner.cookie,
    });
    expect(revokeResponse.status).toBe(200);
    const revoked = await readJson<{ invite: { revokedAt: number | null } }>(revokeResponse);
    expect(revoked.invite.revokedAt).toEqual(expect.any(Number));

    await expectApiError(
      await api(`/api/boards/${boardId}/invites/${secondInvite.invite.id}`, {
        method: "DELETE",
        cookie: bob.cookie,
      }),
      403,
      "forbidden",
    );
    const revokedBody = await expectApiError(
      await api(`/api/invites/${boardId}/${secondInvite.secret}/join`, {
        method: "POST",
        cookie: carol.cookie,
        body: { name: "Carol" },
      }),
      403,
      "invite_invalid",
    );
    expect(revokedBody.error.message).toBe(wrongSecretBody.error.message);
    await expectApiError(
      await api(`/api/invites/${boardId}/${secondInvite.secret}`, {
        cookie: carol.cookie,
      }),
      403,
      "invite_invalid",
    );

    const expiredInviteResponse = await api(`/api/boards/${boardId}/invites`, {
      method: "POST",
      cookie: owner.cookie,
      body: { validTo: Date.now() - 1_000 },
    });
    expect(expiredInviteResponse.status).toBe(201);
    const expiredInvite = await readJson<InviteCreated>(expiredInviteResponse);
    const expiredBody = await expectApiError(
      await api(`/api/invites/${boardId}/${expiredInvite.secret}/join`, {
        method: "POST",
        cookie: carol.cookie,
        body: { name: "Carol" },
      }),
      403,
      "invite_invalid",
    );
    expect(expiredBody.error.message).toBe(wrongSecretBody.error.message);
    await expectApiError(
      await api(`/api/invites/${boardId}/${expiredInvite.secret}`, {
        cookie: carol.cookie,
      }),
      403,
      "invite_invalid",
    );
    expect(await listBoards(carol)).toEqual([]);
  });

  it("stores only a hash of the invite secret", async () => {
    const owner = await createSession();
    const { boardId } = await createBoard(owner);
    const response = await api(`/api/boards/${boardId}/invites`, {
      method: "POST",
      cookie: owner.cookie,
      body: {},
    });
    const created = await readJson<InviteCreated>(response);

    const rows = await runInDurableObject(exports.Board.getByName(boardId), (_instance, state) =>
      state.storage.sql.exec<{ hash: string }>("SELECT hash FROM invites").toArray(),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.hash).not.toBe(created.secret);
    expect(rows[0]?.hash).not.toContain(created.secret);
    expect(rows[0]?.hash).toMatch(INVITE_HASH_PATTERN);
  });
});

describe("board actions", () => {
  it("handles active task transitions, vote upserts, resets, and deletes", async () => {
    const owner = await createSession();
    const { boardId, snapshot: initial } = await createBoard(owner, {
      title: "Estimation",
      username: "Ada",
      tasks: ["one", "two", "three"],
    });
    const taskOne = taskIdByText(initial, "one");
    const taskTwo = taskIdByText(initial, "two");
    const taskThree = taskIdByText(initial, "three");

    const active = await performActionOk(owner, boardId, {
      type: "setActiveTask",
      taskId: taskOne,
    });
    expect(active.board.activeTaskId).toBe(taskOne);
    expect(active.version).toBe(2);

    await expectApiError(
      await performAction(owner, boardId, { type: "setActiveTask", taskId: taskTwo }),
      409,
      "conflict",
    );
    await expectApiError(
      await performAction(owner, boardId, { type: "castVote", taskId: taskTwo, value: 5 }),
      409,
      "conflict",
    );

    const voted = await performActionOk(owner, boardId, {
      type: "castVote",
      taskId: taskOne,
      value: 3,
    });
    expect(voted.votes).toHaveLength(1);
    const firstVoteId = voted.votes[0]?.id;
    expect(voted.votes[0]).toMatchObject({ taskId: taskOne, vote: 3 });

    const revoted = await performActionOk(owner, boardId, {
      type: "castVote",
      taskId: taskOne,
      value: 5,
    });
    expect(revoted.votes).toHaveLength(1);
    expect(revoted.votes[0]).toMatchObject({ id: firstVoteId, taskId: taskOne, vote: 5 });

    await expectApiError(
      await performAction(owner, boardId, { type: "castVote", taskId: taskOne, value: 4 }),
      400,
      "bad_request",
    );

    const updated = await performActionOk(owner, boardId, {
      type: "updateTask",
      taskId: taskTwo,
      patch: { text: "two updated" },
    });
    expect(updated.tasks.find((task) => task.id === taskTwo)?.text).toBe("two updated");

    const done = await performActionOk(owner, boardId, {
      type: "markTaskDone",
      taskId: taskOne,
    });
    expect(done.tasks.find((task) => task.id === taskOne)?.status).toBe("done");
    expect(done.board.activeTaskId).toBe(taskOne);

    const finished = await performActionOk(owner, boardId, {
      type: "finishTask",
      taskId: taskOne,
      estimate: 13,
    });
    expect(finished.board.activeTaskId).toBeNull();
    expect(finished.tasks.find((task) => task.id === taskOne)).toMatchObject({
      status: "done",
      estimate: 13,
    });

    const retaken = await performActionOk(owner, boardId, {
      type: "retakeTask",
      taskId: taskOne,
    });
    expect(retaken.board.activeTaskId).toBe(taskOne);

    const reset = await performActionOk(owner, boardId, {
      type: "resetVotes",
      taskId: taskOne,
    });
    expect(reset.votes).toEqual([]);
    expect(reset.tasks.find((task) => task.id === taskOne)).toMatchObject({
      status: "todo",
      estimate: null,
    });
    expect(reset.board.activeTaskId).toBe(taskOne);

    const movedToReady = await performActionOk(owner, boardId, {
      type: "moveTaskToReady",
      taskId: taskOne,
    });
    expect(movedToReady.board.activeTaskId).toBeNull();
    expect(movedToReady.tasks.find((task) => task.id === taskOne)?.status).toBe("todo");

    const activeThree = await performActionOk(owner, boardId, {
      type: "setActiveTask",
      taskId: taskThree,
    });
    expect(activeThree.board.activeTaskId).toBe(taskThree);
    await performActionOk(owner, boardId, {
      type: "castVote",
      taskId: taskThree,
      value: 8,
    });

    const deleted = await performActionOk(owner, boardId, {
      type: "deleteTask",
      taskId: taskThree,
    });
    expect(deleted.board.activeTaskId).toBeNull();
    expect(deleted.tasks.find((task) => task.id === taskThree)).toBeUndefined();
    expect(deleted.tasks).toHaveLength(2);
    expect(deleted.votes.some((vote) => vote.taskId === taskThree)).toBe(false);

    const activeTwo = await performActionOk(owner, boardId, {
      type: "setActiveTask",
      taskId: taskTwo,
    });
    expect(activeTwo.board.activeTaskId).toBe(taskTwo);
    await expectApiError(
      await performAction(owner, boardId, {
        type: "finishTask",
        taskId: taskTwo,
        estimate: 8,
      }),
      409,
      "conflict",
    );

    await expectApiError(
      await performAction(owner, boardId, {
        type: "deleteTask",
        taskId: crypto.randomUUID(),
      }),
      404,
      "not_found",
    );
    await expectApiError(
      await performAction(owner, boardId, { type: "unknownAction" }),
      400,
      "bad_request",
    );
  });

  it("isolates two boards and scopes access to the owner", async () => {
    const owner = await createSession();
    const bob = await createSession();
    const boardA = await createBoard(owner, {
      title: "Board A",
      username: "Ada",
      tasks: ["a1"],
    });
    const boardB = await createBoard(owner, {
      title: "Board B",
      username: "Ada",
      tasks: ["b1"],
    });

    expect((await listBoards(owner)).map((board) => board.id)).toEqual([
      boardA.boardId,
      boardB.boardId,
    ]);

    const updatedA = await performActionOk(owner, boardA.boardId, {
      type: "addTasks",
      texts: ["a2"],
    });
    expect(updatedA.version).toBe(2);
    expect(updatedA.tasks).toHaveLength(2);

    const untouchedB = await getSnapshot(owner, boardB.boardId);
    expect(untouchedB.version).toBe(1);
    expect(untouchedB.tasks.map((task) => task.text)).toEqual(["b1"]);

    const taskFromA = updatedA.tasks[0]?.id ?? "";
    await expectApiError(
      await performAction(owner, boardB.boardId, {
        type: "updateTask",
        taskId: taskFromA,
        patch: { text: "cross board" },
      }),
      404,
      "not_found",
    );

    const inviteResponse = await api(`/api/boards/${boardA.boardId}/invites`, {
      method: "POST",
      cookie: owner.cookie,
      body: {},
    });
    const invite = await readJson<InviteCreated>(inviteResponse);
    const joinResponse = await api(`/api/invites/${boardA.boardId}/${invite.secret}/join`, {
      method: "POST",
      cookie: bob.cookie,
      body: { name: "Bob" },
    });
    expect(joinResponse.status).toBe(200);
    expect((await listBoards(bob)).map((board) => board.id)).toEqual([boardA.boardId]);

    await expectApiError(
      await api(`/api/boards/${boardA.boardId}`, {
        method: "PATCH",
        cookie: bob.cookie,
        body: { title: "Not allowed" },
      }),
      403,
      "forbidden",
    );

    const renamed = await api(`/api/boards/${boardA.boardId}`, {
      method: "PATCH",
      cookie: owner.cookie,
      body: { title: "Renamed A" },
    });
    expect(renamed.status).toBe(200);
    const renamedSnapshot = await readJson<BoardSnapshot>(renamed);
    expect(renamedSnapshot.board.title).toBe("Renamed A");
    expect((await listBoards(owner)).find((board) => board.id === boardA.boardId)?.title).toBe(
      "Renamed A",
    );

    await expectApiError(
      await api(`/api/boards/${boardA.boardId}`, {
        method: "DELETE",
        cookie: bob.cookie,
      }),
      403,
      "forbidden",
    );
    const deleteResponse = await api(`/api/boards/${boardA.boardId}`, {
      method: "DELETE",
      cookie: owner.cookie,
    });
    expect(deleteResponse.status).toBe(204);

    await expectApiError(await getBoard(owner, boardA.boardId), 404, "not_found");
    expect((await listBoards(owner)).map((board) => board.id)).toEqual([boardB.boardId]);
    expect(await listBoards(bob)).toEqual([]);
    expect((await getSnapshot(owner, boardB.boardId)).version).toBe(1);
    await expectApiError(
      await performAction(owner, boardA.boardId, {
        type: "addTasks",
        texts: ["after delete"],
      }),
      404,
      "not_found",
    );
  });

  it("returns 400 for a malformed board id", async () => {
    const owner = await createSession();
    const response = await getBoard(owner, "not-a-uuid");
    expect(response.status).toBe(400);
    await expectApiError(response, 400, "bad_request");
  });
});

describe("persistence and WebSockets", () => {
  it("survives eviction, hibernates sockets, and broadcasts ordered versions", async () => {
    const owner = await createSession();
    const { boardId, snapshot: initial } = await createBoard(owner, {
      title: "Live",
      username: "Ada",
      tasks: ["one", "two"],
    });

    const socketOne = await connectWebSocket(owner, boardId);
    const firstMessage = await socketOne.nextSnapshot();
    expect(firstMessage.version).toBe(1);
    expect(firstMessage.participants.find((p) => p.userId === owner.userId)?.online).toBe(true);

    const taskOne = taskIdByText(initial, "one");
    const added = await performActionOk(owner, boardId, { type: "addTasks", texts: ["three"] });
    expect(added.version).toBe(2);
    const broadcastTwo = await socketOne.nextSnapshot();
    expect(broadcastTwo.version).toBe(2);
    expect(broadcastTwo.tasks).toHaveLength(3);

    const boardStub = exports.Board.getByName(boardId);
    await evictDurableObject(boardStub);

    const updated = await performActionOk(owner, boardId, {
      type: "updateTask",
      taskId: taskOne,
      patch: { text: "one updated" },
    });
    expect(updated.version).toBe(3);
    const broadcastThree = await socketOne.nextSnapshot();
    expect(broadcastThree.version).toBe(3);
    expect(broadcastThree.tasks.find((task) => task.id === taskOne)?.text).toBe("one updated");

    socketOne.close();
    await evictDurableObject(boardStub, { webSockets: "close" });

    const directoryStub = exports.Directory.getByName("directory");
    await evictDurableObject(directoryStub);
    expect((await listBoards(owner)).map((board) => board.id)).toEqual([boardId]);

    const persisted = await getSnapshot(owner, boardId);
    expect(persisted.version).toBe(3);
    expect(persisted.tasks).toHaveLength(3);
    expect(persisted.tasks.find((task) => task.id === taskOne)?.text).toBe("one updated");

    const socketTwo = await connectWebSocket(owner, boardId);
    const reconnectSnapshot = await socketTwo.nextSnapshot();
    expect(reconnectSnapshot.version).toBe(persisted.version);
    expect(reconnectSnapshot.tasks).toEqual(persisted.tasks);
    expect(reconnectSnapshot.votes).toEqual(persisted.votes);

    const four = await performActionOk(owner, boardId, { type: "addTasks", texts: ["four"] });
    const five = await performActionOk(owner, boardId, { type: "addTasks", texts: ["five"] });
    expect(four.version).toBe(4);
    expect(five.version).toBe(5);

    const broadcastFour = await socketTwo.nextSnapshot();
    const broadcastFive = await socketTwo.nextSnapshot();
    expect(broadcastFour.version).toBe(4);
    expect(broadcastFive.version).toBe(5);
    expect(broadcastFive.tasks.map((task) => task.text)).toContain("five");
    socketTwo.close();
  });

  it("notifies sockets when a board is deleted", async () => {
    const owner = await createSession();
    const { boardId } = await createBoard(owner);
    const socket = await connectWebSocket(owner, boardId);
    await socket.nextSnapshot();

    const deleteResponse = await api(`/api/boards/${boardId}`, {
      method: "DELETE",
      cookie: owner.cookie,
    });
    expect(deleteResponse.status).toBe(204);
    const deletedMessage = await socket.nextMessage();
    expect(deletedMessage).toEqual({ type: "board_deleted", boardId });
  });
});
