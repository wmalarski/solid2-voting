import * as v from "valibot";
import { m } from "../paraglide/messages.js";
import { DomainError } from "./errors";

export const idSchema = v.pipe(
  v.string(() => m.validation_invalid()),
  v.uuid(() => m.validation_invalid()),
);

export function parseOrThrow<TSchema extends v.GenericSchema>(
  schema: TSchema,
  input: unknown,
): v.InferOutput<TSchema> {
  const result = v.safeParse(schema, input);
  if (!result.success) {
    const issue = result.issues[0];
    const path = issue?.path?.map((item) => String(item.key)).join(".");
    const message = issue?.message ?? m.validation_invalid();
    throw new DomainError("bad_request", path ? `${path}: ${message}` : message);
  }
  return result.output;
}
