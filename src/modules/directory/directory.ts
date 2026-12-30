import { DurableObject } from "cloudflare:workers";
import type { BoardSummary } from "../boards/board-types";
import * as directoryRepository from "./directory-repository";
import { initializeDirectorySchema } from "./directory-schema";

export class Directory extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      initializeDirectorySchema(ctx.storage.sql);
    });
  }

  ping() {
    const row = this.ctx.storage.sql.exec<{ value: number }>("SELECT 1 AS value").one();
    return { ok: row.value === 1, name: "Directory" };
  }

  listBoards(userId: string): BoardSummary[] {
    return directoryRepository.listBoards(this.ctx.storage.sql, userId);
  }

  upsertBoard(board: BoardSummary): void {
    this.ctx.storage.transactionSync(() => {
      directoryRepository.upsertBoard(this.ctx.storage.sql, board);
    });
  }

  renameBoard(boardId: string, title: string): void {
    this.ctx.storage.transactionSync(() => {
      directoryRepository.renameBoard(this.ctx.storage.sql, boardId, title);
    });
  }

  deleteBoard(boardId: string): void {
    this.ctx.storage.transactionSync(() => {
      directoryRepository.deleteBoard(this.ctx.storage.sql, boardId);
    });
  }

  addMembership(userId: string, boardId: string): void {
    this.ctx.storage.transactionSync(() => {
      directoryRepository.addMembership(this.ctx.storage.sql, userId, boardId, Date.now());
    });
  }

  removeMembership(userId: string, boardId: string): void {
    this.ctx.storage.transactionSync(() => {
      directoryRepository.removeMembership(this.ctx.storage.sql, userId, boardId);
    });
  }

  syncBoardForUser(userId: string, board: BoardSummary): void {
    this.ctx.storage.transactionSync(() => {
      directoryRepository.upsertBoard(this.ctx.storage.sql, board);
      directoryRepository.addMembership(this.ctx.storage.sql, userId, board.id, Date.now());
    });
  }
}
