import * as v from "valibot";
import { m } from "../../paraglide/messages.js";
import { idSchema } from "../../integrations/validation";

export const FIBONACCI_SEQUENCE = [0, 1, 2, 3, 5, 8, 13, 20] as const;

export type FibonacciValue = (typeof FIBONACCI_SEQUENCE)[number];

export type Vote = {
  id: string;
  taskId: string;
  participantId: string;
  vote: number;
};

export const voteSchema = v.object({
  id: v.string(),
  taskId: v.string(),
  participantId: v.string(),
  vote: v.number(),
});

export const fibonacciValueSchema = v.picklist(FIBONACCI_SEQUENCE, () =>
  m.validation_invalid_estimate(),
);

export const castVoteCommandSchema = v.object({
  taskId: idSchema,
  value: fibonacciValueSchema,
});
export type CastVoteCommand = v.InferOutput<typeof castVoteCommandSchema>;
