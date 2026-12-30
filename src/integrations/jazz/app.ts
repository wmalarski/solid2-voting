import { type RowOf } from "jazz-tools";
import { app } from "./jazz.generated";

export { app };

export type BoardInstance = RowOf<typeof app.boards>;
export type TaskInstance = RowOf<typeof app.tasks>;
export type ParticipantInstance = RowOf<typeof app.participants>;
export type InvitesInstance = RowOf<typeof app.invites>;
export type VoteInstance = RowOf<typeof app.votes>;
