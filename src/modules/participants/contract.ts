import * as v from "valibot";

export const participantNameSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(100));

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
