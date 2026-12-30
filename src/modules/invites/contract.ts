import * as v from "valibot";
import { idSchema } from "../../integrations/validation";
import { participantNameSchema } from "../participants/contract";

export type Invite = {
  id: string;
  validTo: number | null;
  maxUses: number | null;
  uses: number;
  revokedAt: number | null;
  createdAt: number;
  createdBy: string;
};

export type InviteCreated = {
  invite: Invite;
  secret: string;
  code: string;
};

export type InvitePreview = {
  board: {
    id: string;
    title: string;
  };
  invite: Invite;
};

export const inviteSchema = v.object({
  id: v.string(),
  validTo: v.nullable(v.number()),
  maxUses: v.nullable(v.number()),
  uses: v.number(),
  revokedAt: v.nullable(v.number()),
  createdAt: v.number(),
  createdBy: v.string(),
});

export const inviteCreatedSchema = v.object({
  invite: inviteSchema,
  secret: v.string(),
  code: v.string(),
});

export const invitePreviewSchema = v.object({
  board: v.object({
    id: v.string(),
    title: v.string(),
  }),
  invite: inviteSchema,
});

const inviteTokenSchema = v.pipe(v.string(), v.minLength(1), v.maxLength(512));

export const createInviteCommandSchema = v.object({
  validTo: v.optional(v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0)))),
  maxUses: v.optional(
    v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100_000))),
  ),
});
export type CreateInviteCommand = v.InferOutput<typeof createInviteCommandSchema>;

export const revokeInviteCommandSchema = v.object({
  inviteId: idSchema,
});

export const joinWithInviteCommandSchema = v.object({
  secret: inviteTokenSchema,
  name: participantNameSchema,
});
export type JoinWithInviteCommand = v.InferOutput<typeof joinWithInviteCommandSchema>;

export const inviteTokenCommandSchema = v.object({
  token: inviteTokenSchema,
});
