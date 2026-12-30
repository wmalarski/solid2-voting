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
