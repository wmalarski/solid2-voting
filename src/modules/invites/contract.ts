import * as v from "valibot";
import { m } from "../../paraglide/messages.js";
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

const inviteTokenSchema = v.pipe(
  v.string(() => m.validation_invalid()),
  v.minLength(1, () => m.invites_invalid()),
  v.maxLength(512, () => m.invites_invalid()),
);

export const createInviteCommandSchema = v.object({
  validTo: v.optional(
    v.nullable(
      v.pipe(
        v.number(() => m.validation_invalid()),
        v.integer(() => m.validation_invalid()),
        v.minValue(0, () => m.validation_invalid()),
      ),
    ),
  ),
  maxUses: v.optional(
    v.nullable(
      v.pipe(
        v.number(() => m.validation_invalid()),
        v.integer(() => m.invites_max_uses_invalid()),
        v.minValue(1, () => m.invites_max_uses_invalid()),
        v.maxValue(100_000, () => m.invites_max_uses_invalid()),
      ),
    ),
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
