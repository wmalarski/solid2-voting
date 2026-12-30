import * as v from "valibot";
import { m } from "../../paraglide/messages.js";

export const participantNameSchema = v.pipe(
  v.string(() => m.validation_invalid()),
  v.trim(),
  v.minLength(1, () => m.validation_required()),
  v.maxLength(100, () => m.validation_max_length({ max: 100 })),
);

export type Participant = {
  id: string;
  userId: string;
  name: string;
  lastActive: number;
  online: boolean;
};

export const participantSchema = v.object({
  id: v.string(),
  userId: v.string(),
  name: v.string(),
  lastActive: v.number(),
  online: v.boolean(),
});
