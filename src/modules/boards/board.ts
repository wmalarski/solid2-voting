import { DurableObject } from "cloudflare:workers";
import { DomainError, runResult, statusForErrorCode, type Result } from "../../integrations/errors";
import { idSchema, parseOrThrow } from "../../integrations/validation";
import {
  createInviteCommandSchema,
  inviteTokenCommandSchema,
  joinWithInviteCommandSchema,
  revokeInviteCommandSchema,
  type CreateInviteCommand,
  type JoinWithInviteCommand,
} from "../invites/invite-commands";
import type { Invite, InviteCreated, InvitePreview } from "../invites/invite";
import * as inviteRepository from "../invites/invite-repository";
import { generateInviteSecret, hashInviteSecret } from "../invites/invite-secret";
import type { Participant } from "../participants/participant";
import * as participantRepository from "../participants/participant-repository";
import {
  addTasksCommandSchema,
  finishTaskCommandSchema,
  taskIdCommandSchema,
  updateTaskCommandSchema,
  type AddTasksCommand,
  type FinishTaskCommand,
  type TaskIdCommand,
  type UpdateTaskCommand,
} from "../tasks/task-commands";
import { DONE_TASK_STATUS, TODO_TASK_STATUS, type Task } from "../tasks/task";
import * as taskRepository from "../tasks/task-repository";
import { castVoteCommandSchema, type CastVoteCommand } from "../votes/vote-commands";
import * as voteRepository from "../votes/vote-repository";
import { initializeBoardSchema } from "./board-schema";
import {
  boardActionSchema,
  createBoardCommandSchema,
  renameBoardCommandSchema,
  type CreateBoardCommand,
  type RenameBoardCommand,
} from "./board-commands";
import * as boardRepository from "./board-repository";
import type { Board as BoardEntity, BoardSnapshot } from "./board-types";

const VERIFIED_USER_HEADER = "x-verified-user-id";
const CLOSE_CODE_REASONS_WITHOUT_REPLY = new Set([1004, 1005, 1006, 1015]);

type WebSocketAttachment = {
  userId: string;
  participantId: string;
};

type BoardMessage = {
  type: "snapshot";
  snapshot: BoardSnapshot;
};

function isInviteUsable(invite: Invite, now: number): boolean {
  if (invite.revokedAt !== null) {
    return false;
  }
  if (invite.validTo !== null && invite.validTo <= now) {
    return false;
  }
  return true;
}

function isInviteExhausted(invite: Invite): boolean {
  return invite.maxUses !== null && invite.uses >= invite.maxUses;
}

export class Board extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      initializeBoardSchema(ctx.storage.sql);
    });
  }

  ping() {
    const row = this.ctx.storage.sql.exec<{ value: number }>("SELECT 1 AS value").one();
    return { ok: row.value === 1, name: "Board" };
  }

  getSnapshot(userId: string): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      return this.ctx.storage.transactionSync(() => {
        this.requireMember(userId);
        return this.snapshot();
      });
    });
  }

  createBoard(
    boardId: string,
    userId: string,
    input: CreateBoardCommand,
  ): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, boardId);
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(createBoardCommandSchema, input);

      return this.mutate(() => {
        if (boardRepository.getBoard(this.ctx.storage.sql)) {
          throw new DomainError("conflict", "Board already exists");
        }

        const now = Date.now();
        boardRepository.insertBoard(this.ctx.storage.sql, {
          id: boardId,
          title: command.title,
          ownerId: userId,
          activeTaskId: null,
          version: 0,
          createdAt: now,
        });
        participantRepository.insertParticipant(this.ctx.storage.sql, {
          id: crypto.randomUUID(),
          userId,
          name: command.username,
          lastActive: now,
          online: false,
        });

        let position = taskRepository.nextTaskPosition(this.ctx.storage.sql);
        for (const text of command.tasks) {
          taskRepository.insertTask(this.ctx.storage.sql, {
            id: crypto.randomUUID(),
            text,
            estimate: null,
            status: TODO_TASK_STATUS,
            position: position++,
            createdAt: now,
          });
        }
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  renameBoard(userId: string, input: RenameBoardCommand): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(renameBoardCommandSchema, input);

      return this.mutate(() => {
        this.requireOwner(userId);
        boardRepository.updateBoardTitle(this.ctx.storage.sql, command.title);
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  deleteBoard(userId: string): Promise<Result<{ boardId: string }>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);

      const board = this.ctx.storage.transactionSync(() => {
        const ownedBoard = this.requireOwner(userId).board;
        voteRepository.deleteAllVotes(this.ctx.storage.sql);
        inviteRepository.deleteAllInvites(this.ctx.storage.sql);
        taskRepository.deleteAllTasks(this.ctx.storage.sql);
        participantRepository.deleteAllParticipants(this.ctx.storage.sql);
        boardRepository.deleteBoardRow(this.ctx.storage.sql);
        return ownedBoard;
      });

      const deletedMessage = JSON.stringify({ type: "board_deleted", boardId: board.id });
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.send(deletedMessage);
        } catch {
          // The socket is already closing.
        }
        try {
          ws.close(1000, "Board deleted");
        } catch {
          // The socket is already closed.
        }
      }

      return { boardId: board.id };
    });
  }

  addTasks(userId: string, input: AddTasksCommand): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(addTasksCommandSchema, input);

      return this.mutate(() => {
        this.requireMember(userId);
        const now = Date.now();
        let position = taskRepository.nextTaskPosition(this.ctx.storage.sql);
        for (const text of command.texts) {
          taskRepository.insertTask(this.ctx.storage.sql, {
            id: crypto.randomUUID(),
            text,
            estimate: null,
            status: TODO_TASK_STATUS,
            position: position++,
            createdAt: now,
          });
        }
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  updateTask(userId: string, input: UpdateTaskCommand): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(updateTaskCommandSchema, input);

      return this.mutate(() => {
        this.requireMember(userId);
        const task = this.requireTask(command.taskId);
        taskRepository.updateTaskText(this.ctx.storage.sql, task.id, command.patch.text);
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  deleteTask(userId: string, input: TaskIdCommand): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(taskIdCommandSchema, input);

      return this.mutate(() => {
        const { board } = this.requireMember(userId);
        const task = this.requireTask(command.taskId);
        taskRepository.deleteTask(this.ctx.storage.sql, task.id);
        if (board.activeTaskId === task.id) {
          boardRepository.updateBoardActiveTask(this.ctx.storage.sql, null);
        }
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  setActiveTask(userId: string, input: TaskIdCommand): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(taskIdCommandSchema, input);

      return this.mutate(() => {
        const { board } = this.requireMember(userId);
        const task = this.requireTask(command.taskId);
        if (task.status !== TODO_TASK_STATUS) {
          throw new DomainError("conflict", "Only ready tasks can become active");
        }
        this.assertNoOtherActiveTask(board, task.id);
        boardRepository.updateBoardActiveTask(this.ctx.storage.sql, task.id);
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  retakeTask(userId: string, input: TaskIdCommand): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(taskIdCommandSchema, input);

      return this.mutate(() => {
        const { board } = this.requireMember(userId);
        const task = this.requireTask(command.taskId);
        if (task.status !== DONE_TASK_STATUS) {
          throw new DomainError("conflict", "Only finished tasks can be retaken");
        }
        this.assertNoOtherActiveTask(board, task.id);
        boardRepository.updateBoardActiveTask(this.ctx.storage.sql, task.id);
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  castVote(userId: string, input: CastVoteCommand): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(castVoteCommandSchema, input);

      return this.mutate(() => {
        const { board, participant } = this.requireMember(userId);
        const task = this.requireTask(command.taskId);
        if (board.activeTaskId !== task.id) {
          throw new DomainError("conflict", "Task is not active");
        }
        if (task.status !== TODO_TASK_STATUS) {
          throw new DomainError("conflict", "Voting is closed for this task");
        }
        voteRepository.upsertVote(
          this.ctx.storage.sql,
          crypto.randomUUID(),
          task.id,
          participant.id,
          command.value,
        );
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  markTaskDone(userId: string, input: TaskIdCommand): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(taskIdCommandSchema, input);

      return this.mutate(() => {
        const { board } = this.requireMember(userId);
        const task = this.requireTask(command.taskId);
        if (board.activeTaskId !== task.id) {
          throw new DomainError("conflict", "Task is not active");
        }
        if (task.status === DONE_TASK_STATUS) {
          return;
        }
        taskRepository.updateTaskStatus(this.ctx.storage.sql, task.id, DONE_TASK_STATUS);
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  resetVotes(userId: string, input: TaskIdCommand): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(taskIdCommandSchema, input);

      return this.mutate(() => {
        this.requireMember(userId);
        const task = this.requireTask(command.taskId);
        voteRepository.deleteVotesForTask(this.ctx.storage.sql, task.id);
        taskRepository.updateTaskEstimate(this.ctx.storage.sql, task.id, null);
        taskRepository.updateTaskStatus(this.ctx.storage.sql, task.id, TODO_TASK_STATUS);
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  moveTaskToReady(userId: string, input: TaskIdCommand): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(taskIdCommandSchema, input);

      return this.mutate(() => {
        const { board } = this.requireMember(userId);
        const task = this.requireTask(command.taskId);
        this.assertNoOtherActiveTask(board, task.id);
        taskRepository.updateTaskStatus(this.ctx.storage.sql, task.id, TODO_TASK_STATUS);
        if (board.activeTaskId === task.id) {
          boardRepository.updateBoardActiveTask(this.ctx.storage.sql, null);
        }
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  finishTask(userId: string, input: FinishTaskCommand): Promise<Result<BoardSnapshot>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(finishTaskCommandSchema, input);

      return this.mutate(() => {
        const { board } = this.requireMember(userId);
        const task = this.requireTask(command.taskId);
        if (board.activeTaskId !== task.id) {
          throw new DomainError("conflict", "Task is not active");
        }
        if (task.status !== DONE_TASK_STATUS) {
          throw new DomainError("conflict", "Task must be marked done before finishing");
        }
        taskRepository.updateTaskEstimate(this.ctx.storage.sql, task.id, command.estimate);
        boardRepository.updateBoardActiveTask(this.ctx.storage.sql, null);
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
      });
    });
  }

  createInvite(userId: string, input: CreateInviteCommand): Promise<Result<InviteCreated>> {
    return runResult(async () => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(createInviteCommandSchema, input);
      const secret = generateInviteSecret();
      const hash = await hashInviteSecret(secret);

      return this.ctx.storage.transactionSync(() => {
        const { board } = this.requireOwner(userId);
        const invite: Invite = {
          id: crypto.randomUUID(),
          validTo: command.validTo ?? null,
          maxUses: command.maxUses ?? null,
          uses: 0,
          revokedAt: null,
          createdAt: Date.now(),
          createdBy: userId,
        };
        inviteRepository.insertInvite(this.ctx.storage.sql, invite, hash);
        return { invite, secret, code: `${board.id}.${secret}` };
      });
    });
  }

  revokeInvite(userId: string, input: { inviteId: string }): Promise<Result<Invite>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(revokeInviteCommandSchema, input);

      return this.ctx.storage.transactionSync(() => {
        this.requireOwner(userId);
        const invite = inviteRepository.getInviteById(this.ctx.storage.sql, command.inviteId);
        if (!invite) {
          throw new DomainError("not_found", "Invite not found");
        }
        if (invite.revokedAt === null) {
          inviteRepository.revokeInvite(this.ctx.storage.sql, invite.id, Date.now());
        }
        return (
          inviteRepository.getInviteById(this.ctx.storage.sql, invite.id) ?? {
            ...invite,
            revokedAt: Date.now(),
          }
        );
      });
    });
  }

  listInvites(userId: string): Promise<Result<Invite[]>> {
    return runResult(() => {
      parseOrThrow(idSchema, userId);
      return this.ctx.storage.transactionSync(() => {
        this.requireOwner(userId);
        return inviteRepository.listInvites(this.ctx.storage.sql);
      });
    });
  }

  previewInvite(token: string): Promise<Result<InvitePreview>> {
    return runResult(async () => {
      const command = parseOrThrow(inviteTokenCommandSchema, { token });
      const hash = await hashInviteSecret(command.token);

      return this.ctx.storage.transactionSync(() => {
        const board = this.requireBoard();
        const invite = this.findUsableInviteByHash(hash, Date.now());
        if (isInviteExhausted(invite)) {
          throw new DomainError("invite_invalid", "Invalid or expired invite");
        }
        return { board: { id: board.id, title: board.title }, invite };
      });
    });
  }

  joinWithInvite(userId: string, input: JoinWithInviteCommand): Promise<Result<BoardSnapshot>> {
    return runResult(async () => {
      parseOrThrow(idSchema, userId);
      const command = parseOrThrow(joinWithInviteCommandSchema, input);
      const hash = await hashInviteSecret(command.secret);

      let changed = false;
      this.ctx.storage.transactionSync(() => {
        this.requireBoard();
        const now = Date.now();
        const invite = this.findUsableInviteByHash(hash, now);
        const existing = participantRepository.getParticipantByUserId(this.ctx.storage.sql, userId);
        if (existing) {
          return;
        }
        if (isInviteExhausted(invite)) {
          throw new DomainError("invite_invalid", "Invalid or expired invite");
        }

        participantRepository.insertParticipant(this.ctx.storage.sql, {
          id: crypto.randomUUID(),
          userId,
          name: command.name,
          lastActive: now,
          online: false,
        });
        inviteRepository.incrementInviteUses(this.ctx.storage.sql, invite.id);
        boardRepository.incrementBoardVersion(this.ctx.storage.sql);
        changed = true;
      });

      const snapshot = this.snapshot();
      if (changed) {
        this.broadcastSnapshot(snapshot);
      }
      return snapshot;
    });
  }

  async performAction(userId: string, input: unknown): Promise<Result<BoardSnapshot>> {
    try {
      parseOrThrow(idSchema, userId);
      const action = parseOrThrow(boardActionSchema, input);

      switch (action.type) {
        case "addTasks":
          return await this.addTasks(userId, { texts: action.texts });
        case "updateTask":
          return await this.updateTask(userId, {
            taskId: action.taskId,
            patch: action.patch,
          });
        case "deleteTask":
          return await this.deleteTask(userId, { taskId: action.taskId });
        case "setActiveTask":
          return await this.setActiveTask(userId, { taskId: action.taskId });
        case "retakeTask":
          return await this.retakeTask(userId, { taskId: action.taskId });
        case "castVote":
          return await this.castVote(userId, {
            taskId: action.taskId,
            value: action.value,
          });
        case "markTaskDone":
          return await this.markTaskDone(userId, { taskId: action.taskId });
        case "resetVotes":
          return await this.resetVotes(userId, { taskId: action.taskId });
        case "moveTaskToReady":
          return await this.moveTaskToReady(userId, { taskId: action.taskId });
        case "finishTask":
          return await this.finishTask(userId, {
            taskId: action.taskId,
            estimate: action.estimate,
          });
      }
    } catch (error) {
      if (error instanceof DomainError) {
        return { ok: false, error: { code: error.code, message: error.message } };
      }
      throw error;
    }
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return Response.json(
        { error: { code: "bad_request", message: "Expected a WebSocket upgrade" } },
        { status: 426 },
      );
    }

    const userId = request.headers.get(VERIFIED_USER_HEADER);
    if (!userId) {
      return Response.json(
        { error: { code: "unauthorized", message: "Missing verified session" } },
        { status: 401 },
      );
    }

    try {
      parseOrThrow(idSchema, userId);
      const membership = this.ctx.storage.transactionSync(() => {
        const member = this.requireMember(userId);
        participantRepository.updateParticipantLastActive(
          this.ctx.storage.sql,
          member.participant.id,
          Date.now(),
        );
        return member;
      });

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({
        userId,
        participantId: membership.participant.id,
      } satisfies WebSocketAttachment);

      this.broadcastSnapshot(this.snapshot());
      return new Response(null, { status: 101, webSocket: client });
    } catch (error) {
      if (error instanceof DomainError) {
        return Response.json(
          { error: { code: error.code, message: error.message } },
          { status: statusForErrorCode(error.code) },
        );
      }
      throw error;
    }
  }

  override async webSocketMessage(_ws: WebSocket, _message: string | ArrayBuffer): Promise<void> {
    // Mutations arrive over HTTP; this socket only carries server snapshots.
  }

  override async webSocketClose(
    ws: WebSocket,
    code: number,
    reason: string,
    _wasClean: boolean,
  ): Promise<void> {
    const attachment = this.readAttachment(ws);
    this.persistLastActive(attachment);
    this.replyToClose(ws, code, reason);
    const snapshot = this.trySnapshot(ws);
    if (snapshot) {
      this.broadcastSnapshot(snapshot);
    }
  }

  override async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
    const attachment = this.readAttachment(ws);
    this.persistLastActive(attachment);
    try {
      ws.close(1011, "WebSocket error");
    } catch {
      // The socket is already closed.
    }
    const snapshot = this.trySnapshot(ws);
    if (snapshot) {
      this.broadcastSnapshot(snapshot);
    }
  }

  private mutate(operation: () => void): BoardSnapshot {
    this.ctx.storage.transactionSync(operation);
    const snapshot = this.snapshot();
    this.broadcastSnapshot(snapshot);
    return snapshot;
  }

  private requireBoard(): BoardEntity {
    const board = boardRepository.getBoard(this.ctx.storage.sql);
    if (!board) {
      throw new DomainError("not_found", "Board not found");
    }
    return board;
  }

  private requireMember(userId: string): { board: BoardEntity; participant: Participant } {
    const board = this.requireBoard();
    const participant = participantRepository.getParticipantByUserId(this.ctx.storage.sql, userId);
    if (!participant) {
      throw new DomainError("forbidden", "You are not a member of this board");
    }
    return { board, participant };
  }

  private requireOwner(userId: string): { board: BoardEntity; participant: Participant } {
    const member = this.requireMember(userId);
    if (member.board.ownerId !== userId) {
      throw new DomainError("forbidden", "Only the board owner can perform this action");
    }
    return member;
  }

  private requireTask(taskId: string): Task {
    const task = taskRepository.getTask(this.ctx.storage.sql, taskId);
    if (!task) {
      throw new DomainError("not_found", "Task not found");
    }
    return task;
  }

  private assertNoOtherActiveTask(board: BoardEntity, taskId: string): void {
    if (board.activeTaskId !== null && board.activeTaskId !== taskId) {
      throw new DomainError("conflict", "Another task is already active");
    }
  }

  private findUsableInviteByHash(hash: string, now: number): Invite {
    const invite = inviteRepository.getInviteByHash(this.ctx.storage.sql, hash);
    if (!invite || !isInviteUsable(invite, now)) {
      throw new DomainError("invite_invalid", "Invalid or expired invite");
    }
    return invite;
  }

  private connectedUserIds(excluded?: WebSocket): Set<string> {
    const userIds = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === excluded) {
        continue;
      }
      const attachment = this.readAttachment(ws);
      if (attachment) {
        userIds.add(attachment.userId);
      }
    }
    return userIds;
  }

  private readAttachment(ws: WebSocket): WebSocketAttachment | null {
    try {
      const attachment = ws.deserializeAttachment() as Partial<WebSocketAttachment> | null;
      if (
        attachment &&
        typeof attachment.userId === "string" &&
        typeof attachment.participantId === "string"
      ) {
        return { userId: attachment.userId, participantId: attachment.participantId };
      }
    } catch {
      // The socket has no attachment yet or is already closed.
    }
    return null;
  }

  private persistLastActive(attachment: WebSocketAttachment | null): void {
    if (!attachment) {
      return;
    }
    this.ctx.storage.transactionSync(() => {
      if (
        !participantRepository.getParticipantById(this.ctx.storage.sql, attachment.participantId)
      ) {
        return;
      }
      participantRepository.updateParticipantLastActive(
        this.ctx.storage.sql,
        attachment.participantId,
        Date.now(),
      );
    });
  }

  private snapshot(excluded?: WebSocket): BoardSnapshot {
    const board = this.requireBoard();
    const onlineUserIds = this.connectedUserIds(excluded);
    return {
      board,
      tasks: taskRepository.listTasks(this.ctx.storage.sql),
      participants: participantRepository
        .listParticipants(this.ctx.storage.sql)
        .map((participant) => ({
          id: participant.id,
          userId: participant.userId,
          name: participant.name,
          lastActive: participant.lastActive,
          online: onlineUserIds.has(participant.userId),
        })),
      votes: voteRepository.listVotes(this.ctx.storage.sql),
      version: board.version,
    };
  }

  private trySnapshot(excluded?: WebSocket): BoardSnapshot | null {
    try {
      return this.snapshot(excluded);
    } catch (error) {
      if (error instanceof DomainError && error.code === "not_found") {
        return null;
      }
      throw error;
    }
  }

  private broadcastSnapshot(snapshot: BoardSnapshot): void {
    const message: BoardMessage = { type: "snapshot", snapshot };
    const serialized = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(serialized);
      } catch {
        // A closing socket is skipped; its close handler will clean up presence.
      }
    }
  }

  private replyToClose(ws: WebSocket, code: number, reason: string): void {
    try {
      if (code >= 1000 && code < 5000 && !CLOSE_CODE_REASONS_WITHOUT_REPLY.has(code)) {
        ws.close(code, reason);
      } else {
        ws.close();
      }
    } catch {
      // The socket is already closed.
    }
  }
}
