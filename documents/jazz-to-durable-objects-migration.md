# Migrating from Jazz to Cloudflare Durable Objects

Status: **planned / not yet implemented**

This document is the reference plan for replacing the `jazz-tools` integration with
Cloudflare-native Durable Objects (DOs). Agents working on this migration should read this
file together with `AGENTS.md` and the installed `solid-2.0`, `durable-objects`,
`workers-best-practices`, and `cloudflare` skills before editing code.

## Goals and locked-in decisions

Replace Jazz with a server-authoritative, real-time Durable Objects backend:

- **One SQLite-backed `Board` DO per board** for all board state, commands, votes,
  participants, invites, and WebSocket subscriptions.
- **One `Directory` DO** for the user-scoped board list (membership projection).
- **Online-only**: no local database, no offline editing, no mutation queue. Require a
  connection for mutations and surface connection status in the UI.
- **Anonymous browser identity**: a signed `HttpOnly` session cookie containing a random
  `userId`. No login UI, no cross-device recovery. Clearing cookies loses access.
- **Invite-gated boards**: users only see boards they created or joined. Entering another
  board requires a valid invite code.
- **Fresh start**: no Jazz data export/import is needed. Existing Jazz data can be
  discarded.
- **Remove Jazz completely** at the end: code, dependency, scripts, env keys, generated
  files, snapshots, lint/knip exceptions.

Non-goals for this migration:

- Offline-first behavior or conflict resolution/CRDTs.
- Real accounts, OAuth, passkeys, or cross-device identity.
- Short human-friendly invite codes that need brute-force throttling (use high-entropy
  codes).
- Board-level analytics, audit logs, or server-side rendering of board data.

## Current state

Jazz is isolated under `src/integrations/jazz/`:

- `schema.ts` defines tables `boards`, `tasks`, `participants`, `votes`, `invites`.
- `jazz.generated.ts`, `jazz.app.json`, `jazz.permissions.json`, and
  `migrations/snapshots/*` are generated/schema artifacts.
- `provider.tsx` starts the Jazz local-first client with a device account.
- `auth-provider.tsx` exposes `accountId` as the user identity.
- `create-subscribe-all-store.ts` and `create-subscribe-one-signal.ts` are the reactive
  query layer.
- `app.ts` re-exports generated row types (`BoardInstance`, `TaskInstance`, etc.).
- `constants.ts` defines `TODO_TASK_STATUS` and `DONE_TASK_STATUS`.

Components call Jazz directly (`useJazzContext().transaction/insert/update/delete`) in:

- `src/modules/boards/client/boards-list.tsx`
- `src/modules/tasks/client/ready-tasks-column.tsx`
- `src/modules/tasks/client/active-task-column.tsx`
- `src/modules/tasks/client/finished-tasks-column.tsx`
- `src/modules/tasks/client/task-action-menu.tsx`
- `src/modules/participants/client/contexts/participants-context.tsx`
- `src/modules/boards/client/contexts/board-context.tsx`
- `src/modules/tasks/client/contexts/active-task-context.tsx`

Build/config references to remove later:

- `package.json`: `jazz-tools` dependency, `jazz:generate` script.
- `.env`: `VITE_JAZZ_API_KEY`.
- `knip.json`: `src/integrations/jazz/schema.ts` entry and generated-file ignore.
- `lint/config.ts`: generated-file ignore.
- `src/app-client.tsx`: `JazzProvider`.

The app is deployed as a single Worker via `cloudflare.config.ts` with
`entrypoint: "virtual:solid-ssr-handler"` and the Cloudflare Vite plugin. `src/worker.ts`
currently only re-exports the virtual SSR handler for the Workers Vitest runner.

## Target architecture

```text
Browser (Solid client)
  |  signed HttpOnly session cookie -> userId
  |
  |-- HTTP /api/boards                    -> Directory DO (user's board list)
  |-- HTTP /api/invites/:boardId/:token   -> Board DO (validate/join invite)
  |-- HTTP /api/boards/:boardId/actions   -> Board DO (mutations, returns version)
  |-- WS   /api/boards/:boardId/ws        -> Board DO (hibernatable snapshots)
                                                 |
                                      SQLite: board, participants, tasks,
                                              votes, invites
```

### Why these boundaries

- `Board` is the coordination atom: board state, participant membership, invite checks,
  voting, active-task transitions, presence, and broadcasts all live in one DO, so they
  are strongly consistent without distributed transactions.
- `Directory` only serves the board-list UI. It stores a projection of
  `{ id, title, ownerId, createdAt }` plus `(userId, boardId)` memberships. It is not the
  authority for board contents or access; `Board` verifies membership on every request.
- A single `Directory` DO is acceptable at this app's scale. If board lists later need
  per-user/per-team scale, split it per user or team.

### Transport and consistency model

- **Mutations** use HTTP `POST` endpoints handled by the Worker, which validates the
  session and calls a typed RPC method on the relevant DO stub. The DO executes the
  validation and SQLite write inside `ctx.storage.transactionSync(...)`, increments the
  board's monotonic `version`, broadcasts a change, and returns the new snapshot to the
  caller.
- **Reads/live updates** use one WebSocket per open board, handled by the DO with the
  **Hibernation WebSocket API** (`ctx.acceptWebSocket(ws, tags)`,
  `ctx.getWebSockets()`, `webSocketMessage`/`webSocketClose`/`webSocketError`). Store
  `{ userId, participantId }` in `ws.serializeAttachment(...)`; never rely on in-memory
  maps across hibernation.
- On connect the DO sends a full board snapshot. After each mutation it broadcasts the
  new snapshot with `version`. Clients ignore snapshots older than their current version
  and reconcile into Solid stores by `id`. Boards are small; full snapshots are
  intentional and much simpler than rebuilding Jazz's query language. Add targeted
  deltas only if board size becomes a problem.
- Mutations are eventually consistent for the directory projection: update `Board`
  first, then `Directory`. If the directory update fails, retry idempotently (e.g. on
  next join/open) and never block board state on it.
- Presence: derive online status from WebSocket attachments/tags after hibernation.
  Persist `lastActive` on connect/close or throttled changes instead of a 60-second
  interval write.

## Identity and sessions

- Mint a random `userId` with `crypto.randomUUID()` (never `Math.random()`).
- Store it in a signed cookie: `HttpOnly; Secure; SameSite=Lax; Path=/`, long expiry
  (e.g. one year). Sign with HMAC using a Worker secret, not a hardcoded value and not
  `VITE_*`. Verify with a constant-time comparison.
- Session creation can be implicit on the first `/api` request or an explicit
  `POST /api/session`. The client may keep the existing "Continue" button to trigger it.
- The Worker is the only place that reads the cookie and derives `userId`. It passes
  `userId` explicitly to DO methods. DOs must never trust a client-supplied `userId`.
- For mutating requests, check `Origin`/`Sec-Fetch-Site` in addition to `SameSite=Lax`
  to reduce CSRF risk.
- Clearing cookies or using another browser creates a new identity with no access to
  previous boards. This is accepted.

## Membership and board visibility

- `BoardsList` lists only boards for the session user via `Directory.listBoards(userId)`.
- Creating a board atomically creates the `Board` DO state with the owner participant,
  then inserts the board/membership into `Directory`.
- Opening a board without membership gets `403` and an invite/join screen. The same
  check guards `/actions` and the WebSocket upgrade before accepting the socket.
- Joining with an invite creates a participant for the session `userId` (idempotent if
  already present) and adds `Directory` membership.
- Deleting a board is owner-only: delete/clear the `Board` DO storage, then remove the
  directory entry and memberships.
- Renaming updates `Board` first, then the `Directory` projection.

## Invite system

Invite codes are self-routing so no global invite lookup is required:

```text
invite code = <boardId>.<randomSecret>
join URL    = /join/<boardId>/<randomSecret>
```

- `randomSecret` is 128 bits from `crypto.getRandomValues`, encoded base64url/base32.
  Do not use short numeric codes without rate limiting.
- `Board` stores `sha256(secret)` only, never the plaintext secret. The plaintext is
  shown/copied once when created.
- Recommended defaults: owner-managed invite creation/revocation; one or more active
  persistent multi-use links per board; optional expiry and optional `max_uses`.
- Server validation in `Board.joinWithInvite`:
  1. Hash the supplied secret and find an active invite.
  2. Reject if revoked, expired (`valid_to` in the past), or `uses >= max_uses`.
  3. Return existing participant if `userId` already joined (idempotent).
  4. Otherwise insert participant, increment `uses`, return board summary.
- Worker then updates `Directory` membership. If that step fails, retrying the same join
  is safe because the participant insert is idempotent.
- Join UX: `/join/:boardId/:token` shows a username/name form (like create-board),
  submits join, then navigates to the board and refreshes the board list.
- Use a generic invalid/expired message for all rejected codes. Avoid logging invite
  secrets; set a restrictive `Referrer-Policy` if links are exposed. Revocation is the
  primary control because links are shareable.
- Decide during implementation whether non-owner participants can view/copy the invite
  link (default: owner-only).

## Data schema

### `Board` DO (SQLite)

`boardId` is implicit because each DO is one board. Keep returned API objects including
`boardId`/`board` fields where the existing UI types expect them.

```sql
CREATE TABLE IF NOT EXISTS board (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  active_task_id TEXT,
  version INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS participants (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  last_active INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  estimate INTEGER,
  status TEXT NOT NULL CHECK (status IN ('todo', 'done')),
  position INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS votes (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  vote INTEGER NOT NULL,
  UNIQUE (task_id, participant_id)
);

CREATE TABLE IF NOT EXISTS invites (
  id TEXT PRIMARY KEY,
  hash TEXT NOT NULL UNIQUE,
  valid_to INTEGER,
  max_uses INTEGER,
  uses INTEGER NOT NULL DEFAULT 0,
  revoked_at INTEGER,
  created_at INTEGER NOT NULL,
  created_by TEXT NOT NULL
);
```

Notes:

- Enable foreign keys and use indexes on `votes(task_id)`, `votes(participant_id)`,
  `participants(user_id)`, and `tasks(status, position)`.
- Initialize schema once in the constructor inside `blockConcurrencyWhile(...)`.
  Use DO storage transactions for multi-statement commands.
- `active_task_id` must be null or reference a task in this board; deleting a task must
  clear `active_task_id` if needed and cascade its votes.
- Board snapshot type should include derived `votesViaTask` or keep separate arrays and
  derive in the client. Prefer a clean typed `BoardSnapshot`:
  ```ts
  type BoardSnapshot = {
    board: Board;
    tasks: Task[];
    participants: Participant[];
    votes: Vote[];
    version: number;
  };
  ```
  Map `TaskInstance`-like UI needs in one selector/store layer rather than preserving
  Jazz's query builder.

### `Directory` DO (SQLite)

```sql
CREATE TABLE IF NOT EXISTS boards (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS memberships (
  user_id TEXT NOT NULL,
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, board_id)
);
```

Index `memberships(user_id)` for `listBoards`.

## Domain commands

Move validation schemas and shared types to a neutral `src/domain/` module (e.g.
`src/domain/board.ts`, `src/domain/commands.ts`) that both Worker and client can import.
Use valibot for server-authoritative validation and reuse existing client form schemas
where sensible. The server owns validation; the client validates for UX only.

Replace generic `insert/update/delete/transaction` calls with these commands:

| Current UI location                       | New command / route                                                                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `CreateBoardDialog`                       | `createBoard({ title, username, tasks })` -> creates board, initial tasks, owner participant, directory membership; returns board id |
| `UpdateBoardDialog` / `DeleteBoardDialog` | `renameBoard(boardId, title)`, `deleteBoard(boardId)`                                                                                |
| `InsertTasksDialog`                       | `addTasks(boardId, texts)`                                                                                                           |
| `TaskActionMenu`                          | `updateTask(taskId, patch)`, `deleteTask(taskId)`                                                                                    |
| Ready/Finished columns                    | `setActiveTask(taskId)` (reject if another active task exists), `retakeTask(taskId)`                                                 |
| `VotingForm`                              | `castVote(taskId, value)` — participant derived from `userId`; upsert on `(task_id, participant_id)`; validate Fibonacci value/range |
| `ShowVotesButton`                         | `markTaskDone(taskId)`                                                                                                               |
| `ResetDialog`                             | `resetVotes(taskId)` — delete votes, set `estimate = null`, `status = 'todo'`                                                        |
| `MoveToReadyDialog`                       | `moveTaskToReady(taskId)` — status `todo`, clear `active_task_id`                                                                    |
| `MoveToFinishedDialog`                    | `finishTask(taskId, estimate)` — clear `active_task_id`, set estimate                                                                |
| `ParticipantsPush`                        | WebSocket presence; persist `lastActive` on connect/close or throttled                                                               |
| invite UI                                 | `createInvite(boardId, { validTo?, maxUses? })`, `revokeInvite(boardId, inviteId)`, `joinWithInvite(boardId, token, name)`           |

Every Board command asserts membership for the passed `userId` (except
`joinWithInvite`, which validates the invite and creates membership) and checks entity
ownership/board scope before writing.

## HTTP and WebSocket surface

All API routes live in the Worker before SSR fallback. Prefix them under `/api` (or a
chosen namespace) so the virtual SSR handler can handle everything else.

```text
POST   /api/session                          ensure signed session cookie (optional)
GET    /api/boards                           list caller's boards (Directory)
POST   /api/boards                           create board (Board + Directory)
GET    /api/boards/:boardId                  snapshot (membership required)
PATCH  /api/boards/:boardId                  rename board (owner)
DELETE /api/boards/:boardId                  delete board (owner)
GET    /api/invites/:boardId/:token          validate invite / board preview
POST   /api/invites/:boardId/:token/join     join board with name
POST   /api/boards/:boardId/invites          create invite (owner)
DELETE /api/boards/:boardId/invites/:inviteId revoke invite (owner)
POST   /api/boards/:boardId/actions          command dispatcher or typed subroutes
WS     /api/boards/:boardId/ws               live snapshot subscription
```

Prefer explicit action routes or one typed action payload validated server-side; avoid
spreading generic SQL/JSON patch operations into the API. Mutation responses and WS
messages include `version`; clients reconcile snapshots using `reconcile(..., "id")`.

## Worker entrypoint and Cloudflare config

Main technical risk to validate first: combining Solid's
`virtual:solid-ssr-handler` with top-level DO exports. The current entrypoint is a
virtual string; DO exports require a module entrypoint that exports classes.

Planned shape (verify exact `cf/config` helpers with generated types and current docs):

```ts
// cloudflare.config.ts
import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "solid2-voting",
    compatibilityDate: "2025-04-03", // see note below
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    exports: {
      Board: exports.durableObject({ storage: "sqlite" }),
      Directory: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
```

```ts
// src/worker.ts
import { DurableObject } from "cloudflare:workers";
import handler from "virtual:solid-ssr-handler";

export class Board extends DurableObject<Env> {
  /* ... */
}
export class Directory extends DurableObject<Env> {
  /* ... */
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, env, ctx);
    }
    return handler.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
```

Notes:

- `ctx.exports` (loopback bindings to the Worker's own DO exports) is on by default for
  compatibility dates `2025-11-17` or later; for the current `2025-04-03` date add the
  `enable_ctx_exports` compatibility flag or bump the date after reviewing compatibility
  changes. Alternatively bind with
  `bindings.durableObject({ worker: entrypoint, exportName: "Board" })`.
- Verify whether `handler` exposes `fetch` or needs wrapper adaptation; preserve any
  other handler fields if present. Do not break SSR asset rendering.
- Do not add Wrangler config files or use Wrangler commands. This project uses `cf`
  CLI 1.0 and `cloudflare.config.ts`. After editing config run
  `pnpm cf-typegen` (`cf workers types`).
- Session/invite secrets must be configured as Worker secrets for deployment, not
  committed in `.env` or source. Add local-dev handling if needed without committing
  secrets.
- Keep `src/worker.ts` usable as the Vitest `main` entry so the existing worker test
  project can exercise routes and DOs.

## Client data layer

Replace Jazz providers/hooks with a small domain client:

- `SessionProvider` / `createSession` — ensures cookie session, exposes `userId` (and
  loading/error state). No Jazz session status/device account logic.
- `createBoardsStore()` — fetches `/api/boards`; exposes board list and create/join
  actions; refetch/update after create/delete/rename/join. Keep the list scoped to the
  current user.
- `createBoardStore(boardId)` — opens one WebSocket, holds one `BoardSnapshot` in a
  Solid store (`reconcile` by id), tracks `version` and connection state, exposes derived
  selectors and command methods. Reconnect with backoff and jitter; ignore stale
  snapshots; show reconnect/offline state and disable mutations while disconnected.
- Preserve Solid 2.0 rules from `AGENTS.md`: read props without destructuring; effects
  use `createEffect(compute, apply)`; never write signals/stores in memos/effect computes
  or component bodies; use `onSettled` for setup/cleanup; use `@solidjs/web` imports.
- Replace the per-column queries with selectors over the single snapshot:
  - ready tasks: `status === "todo" && id !== activeTaskId`
  - finished tasks: `status === "done" && id !== activeTaskId`
  - active task: find by `board.activeTaskId`, votes filtered by `taskId`
  - participants and current participant by `userId`
- Use `createMemo`/`createProjection` for derived maps (e.g. votes by participant) instead
  of creating subscriptions per column/context.
- All UI labels for connection/join/invite dialogs go in `messages/en.json` and use
  `m.message_key()` from `~/paraglide/messages.js`; never edit `src/paraglide/`.

## Implementation phases

Work in small commits; keep `main` working at phase boundaries where possible.

### Phase 0 — Entrypoint and bindings spike

1. Add minimal `Board`/`Directory` DO classes extending `DurableObject` with SQLite
   schema initialization and a ping method.
2. Replace `cloudflare.config.ts` entrypoint with `src/worker.ts`, export DOs via
   `exports.durableObject({ storage: "sqlite" })`, and wrap SSR fallback plus one test
   `/api/ping` route.
3. Choose `ctx.exports` with `enable_ctx_exports`/compat-date bump or explicit
   `bindings.durableObject`; run `pnpm cf-typegen`.
4. Verify `pnpm dev`, `pnpm build`, `pnpm preview`, and `pnpm test:worker` all work and
   SSR still renders. Fix wrapper assumptions before domain work.

Acceptance: Worker builds and serves SSR plus `/api/ping`; worker tests can reach a DO
through the Worker or typed binding.

### Phase 1 — Server domain, session, Directory, and Board DO

1. Create `src/domain/` types, status constants (move `TODO_TASK_STATUS` /
   `DONE_TASK_STATUS` from Jazz), and valibot command schemas.
2. Implement session cookie helper (mint/parse/verify/sign) with Worker secret.
3. Implement `Directory` DO: schema, `listBoards(userId)`, upsert/rename/delete,
   add/remove membership.
4. Implement `Board` DO:
   - schema/migrations in constructor with `blockConcurrencyWhile`;
   - snapshot builder and version increments;
   - all domain commands with membership/scope checks and transactions;
   - invite creation (hash secret, return plaintext once), revocation, validation and
     idempotent `joinWithInvite`;
   - WebSocket accept, serialize attachments, snapshot on connect, broadcast after
     mutations, hibernation handlers; reject non-members before accepting.
5. Implement Worker API routes with auth, input validation, error mapping
   (`400/401/403/404/409`), and directory projection updates.
6. Add worker tests:
   - session creation, cookie tampering, missing/invalid cookie;
   - unjoined user cannot list/read/mutate/subscribe to a board;
   - create board seeds tasks/participant atomically and adds directory membership;
   - invite join is idempotent, respects expiry/revocation/max uses;
   - board list is scoped to memberships;
   - vote upsert, reset votes, move/finish/delete task rules, active task uniqueness;
   - two boards have isolated state and no cross-board access;
   - persistence across DO restart/eviction and WebSocket reconnect snapshot version;
   - broadcast order/version handling.

Acceptance: all server behavior is covered by worker tests without any UI changes.

### Phase 2 — Client data layer and dashboard rewrite

1. Add session provider and `createBoardsStore`/`createBoardStore` with WebSocket
   lifecycle/reconnect and snapshot reconciliation.
2. Add domain action wrappers around API calls, with typed results and error handling.
3. Create join/invite screens and owner invite controls; add `/join/...` routing from
   the existing `Router`/board-id context (client-only route handling is fine).
4. Rewrite `boards-list.tsx` to use the boards store and new dialogs: scoped list,
   create, rename/delete, join with code, invite management.
5. Rewrite contexts/columns/forms (`board-context`, `participants-context`,
   `active-task-context`, ready/finished/active columns, `task-action-menu`) to read the
   single board store and call domain commands. Remove `useJazzContext`,
   `useSessionOrThrow` Jazz usage, and old subscribe helpers.
6. Add optimistic/local pending handling only if needed (e.g. vote click response
   applies returned snapshot immediately); otherwise rely on mutation response broadcast
   and show pending/disabled state.
7. Add/adjust browser tests for key interactions if practical (create board, invite
   join, vote update, connection loss/reconnect).

Acceptance: app is fully usable on DOs with Jazz still installed but unused.

### Phase 3 — Remove Jazz and finish checks

1. Delete `src/integrations/jazz/` (including snapshots/generated files).
2. Remove `jazz-tools` from `package.json` and update lockfile via package manager.
3. Remove `jazz:generate`, `VITE_JAZZ_API_KEY`, knip entries, lint ignore, Jazz imports
   in `app-client.tsx`, and any Jazz comments in `app.tsx`/README/AGENTS.
4. Remove old migration docs/artifacts if specific to Jazz; keep this document under
   `documents/`.
5. Run full validation:
   - `pnpm check:i18n`
   - `pnpm exec vp check`
   - `pnpm knip`
   - `pnpm test` (worker and browser as applicable)
   - `pnpm build`
   - dev diagnostics in `pnpm dev` with no `[CODE]` warnings for touched reactive code.
6. Update `AGENTS.md` if it references Jazz or needs a pointer to this document.

Acceptance: no `jazz` references remain except historical git history/docs if retained;
all checks pass; build deploys as a single Worker with DO bindings.

## Testing notes

- Follow the `durable-objects` skill's testing reference and existing
  `@cloudflare/vitest-plugin` worker project in `vite.config.ts`.
- Prefer integration tests through Worker HTTP/WS routes for auth/API contracts and
  direct DO tests for command invariants and storage persistence.
- Verify that different DO identities are isolated and that state survives eviction
  (not merely repeated calls in one instance).
- For WebSocket tests, verify unauthorized upgrades are rejected before
  `acceptWebSocket`, and that reconnect delivers a coherent snapshot at the current
  version.
- Always test invite negative cases (wrong secret, expired, revoked, exhausted uses)
  and cross-user board list isolation.

## Risks and gotchas

- **SSR virtual handler + DO exports**: validate in Phase 0. If the virtual handler has
  no callable `fetch` or conflicts with a custom entrypoint, adapt the wrapper or choose
  an alternative composition without creating Wrangler config files.
- **Directory projection drift**: never make access decisions from `Directory`; always
  verify membership in `Board`. Make projection updates idempotent and repair-friendly.
- **Invite security**: high-entropy secrets, hash at rest, constant-time session checks,
  generic error responses, no secret logging, owner-only management, optional expiry.
- **Online-only UX**: the prior local-first app updated instantly and worked offline.
  Add reconnect state, clear errors, and mutation pending state so the UI does not
  silently lose actions.
- **Compatibility date**: changing Worker runtime behavior can affect other code; review
  compatibility changes if bumping from `2025-04-03`, or use `enable_ctx_exports`.
- **Solid reactivity**: avoid introducing effects that write stores; keep derived state
  derived and use projections/memos as in `derived-state` guidance.
- **Secrets**: use Worker secrets for session signing; never commit to `.env` or config.
- **DO storage cleanup**: deleting a board should clear Durable Object storage (and
  directory rows/memberships); ensure stale connections/messages cannot recreate a
  deleted board.
