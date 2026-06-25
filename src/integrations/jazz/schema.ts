import { co, z } from "jazz-tools";

export const PARTICIPANTS_FEED_TYPE = "partipicants-feed";

export const ParticipantsFeedSchema = co.feed(
  z.object({
    online: z.boolean(),
  }),
);

export const ProfileSchema = co
  .profile({
    name: z.string(),
  })
  .withPermissions({
    onCreate: (newGroup) => newGroup.makePublic(),
  });

export const VoteSchema = co.map({
  vote: z.number(),
});

export const VotesListSchema = co.list(VoteSchema);

export const TaskSchema = co.map({
  text: z.string(),
  estimate: z.number().optional(),
  status: z.union([z.literal("todo"), z.literal("done")]).default("todo"),
  votes: VotesListSchema,
});

export const TaskListSchema = co.list(TaskSchema);

export const BoardSchema = co.map({
  participants: ParticipantsFeedSchema,
  tasks: TaskListSchema,
  title: z.string(),
  activeTask: TaskSchema.optional(),
});

export const BoardsListSchema = co.list(BoardSchema);

export const BoardAccountRoot = co.map({
  boards: co.list(BoardSchema),
});

export const BoardAccount = co
  .account({
    profile: ProfileSchema,
    root: BoardAccountRoot,
  })
  .withMigration((account) => {
    if (!account.$jazz.has("root")) {
      account.$jazz.set("root", {
        boards: [],
      });
    }
    if (!account.$jazz.has("profile")) {
      account.$jazz.set("profile", {
        name: "Anonymous user",
      });
    }
  });

export type VoteInstance = co.loaded<typeof VoteSchema>;
export type VotesListInstance = co.loaded<typeof VotesListSchema>;
export type TaskInstance = co.loaded<typeof TaskSchema>;
export type TaskListInstance = co.loaded<typeof TaskListSchema>;
export type BoardInstance = co.loaded<typeof BoardSchema>;
export type BoardsListInstance = co.loaded<typeof BoardsListSchema>;
export type PartipicantsFeedInstance = co.loaded<typeof ParticipantsFeedSchema>;

export type SectionInstanceInput = co.input<typeof VoteSchema>;
export type TaskInstanceInput = co.input<typeof TaskSchema>;
