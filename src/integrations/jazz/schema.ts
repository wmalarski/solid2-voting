import { schema as s } from "jazz-tools";

// export const PARTICIPANTS_FEED_TYPE = "partipicants-feed";

// export const ParticipantsFeedSchema = co.feed(
//   z.object({
//     online: z.boolean(),
//   }),
// );

// export const ProfileSchema = co
//   .profile({
//     name: z.string(),
//   })
//   .withPermissions({
//     onCreate: (newGroup) => newGroup.makePublic(),
//   });

const BOARDS_TABLE = "boards";
const TASKS_TABLE = "tasks";

const schema = {
  votes: s.table({
    vote: s.int(),
    taskId: s.ref(TASKS_TABLE),
    userId: s.string(),
  }),
  participants: s.table({
    name: s.string(),
    boardId: s.ref(BOARDS_TABLE),
    lastActive: s.timestamp(),
    userId: s.string(),
  }),
  [TASKS_TABLE]: s.table({
    text: s.string(),
    estimate: s.int().optional(),
    status: s.enum("todo", "done"),
    boardId: s.ref(BOARDS_TABLE),
  }),
  [BOARDS_TABLE]: s.table({
    title: s.string(),
    activeTaskId: s.ref(TASKS_TABLE).optional(),
    ownerId: s.string(),
  }),
  invites: s.table({
    hash: s.string(),
    validTo: s.timestamp(),
    boardId: s.ref(BOARDS_TABLE),
  }),
};

type AppSchema = s.Schema<typeof schema>;
export const app: s.App<AppSchema> = s.defineApp(schema);

export type BoardInstance = s.RowOf<typeof app.boards>;
export type TaskInstance = s.RowOf<typeof app.tasks>;
export type VoteInstance = s.RowOf<typeof app.votes>;

// export const BoardsListSchema = co.list(BoardsTable);

// export const BoardAccountRoot = co.map({
//   boards: co.list(BoardsTable),
// });

// export const BoardAccount = co
//   .account({
//     profile: ProfileSchema,
//     root: BoardAccountRoot,
//   })
//   .withMigration((account) => {
//     if (!account.$jazz.has("root")) {
//       account.$jazz.set("root", {
//         boards: [],
//       });
//     }
//     if (!account.$jazz.has("profile")) {
//       account.$jazz.set("profile", {
//         name: "Anonymous user",
//       });
//     }
//   });

// export type VoteInstance = co.loaded<typeof VotesTable>;
// export type VotesListInstance = co.loaded<typeof VotesListSchema>;
// export type TaskInstance = co.loaded<typeof TasksTable>;
// export type TaskListInstance = co.loaded<typeof TaskListSchema>;
// export type BoardInstance = co.loaded<typeof BoardsTable>;
// export type BoardsListInstance = co.loaded<typeof BoardsListSchema>;
// export type PartipicantsFeedInstance = co.loaded<typeof ParticipantsFeedSchema>;

// export type VoteInstanceInput = co.input<typeof VotesTable>;
// export type TaskInstanceInput = co.input<typeof TasksTable>;
