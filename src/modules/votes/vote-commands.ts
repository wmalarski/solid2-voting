import * as v from "valibot";
import { idSchema } from "../../integrations/validation";
import { FIBONACCI_SEQUENCE } from "./vote";

export const fibonacciValueSchema = v.picklist(FIBONACCI_SEQUENCE);

export const castVoteCommandSchema = v.object({
  taskId: idSchema,
  value: fibonacciValueSchema,
});
export type CastVoteCommand = v.InferOutput<typeof castVoteCommandSchema>;
