import { getLoadedOrUndefined, type MaybeLoaded } from "jazz-tools";
import type {
  BoardInstance,
  PartipicantsFeedInstance,
  TaskInstance,
  TaskInstanceInput,
  TaskListInstance,
  VoteInstance,
  VoteInstanceInput,
  VotesListInstance,
} from "~/integrations/jazz/schema";

export type WithId<T> = T & { id: string };

export type VoteModel = WithId<VoteInstanceInput> & {
  ownerId: string;
};

export type TaskModel = WithId<
  Omit<TaskInstanceInput, "votes"> & {
    votes: VoteModel[];
  }
>;

export type BoardModel = {
  tasks: TaskModel[];
  currentTaskId: string | null;
};

const mapToVoteModel = (section: MaybeLoaded<VoteInstance>): VoteModel | null => {
  const loaded = getLoadedOrUndefined(section);

  if (!loaded) {
    return null;
  }

  return {
    id: section.$jazz.id,
    vote: loaded.vote,
    ownerId: loaded.$jazz.owner.$jazz.id,
  };
};

const mapToVoteModels = (votes: MaybeLoaded<VotesListInstance>): VoteModel[] => {
  const models: VoteModel[] = [];

  getLoadedOrUndefined(votes)?.forEach((vote) => {
    const model = mapToVoteModel(vote);
    if (model) {
      models.push(model);
    }
  });

  return models;
};

const mapToTaskModel = (task: MaybeLoaded<TaskInstance>): TaskModel | null => {
  const loaded = getLoadedOrUndefined(task);

  if (!loaded) {
    return null;
  }

  return {
    estimate: loaded.estimate,
    id: task.$jazz.id,
    status: loaded.status,
    text: loaded.text,
    votes: mapToVoteModels(loaded.votes),
  };
};

const mapToTaskModels = (tasks: MaybeLoaded<TaskListInstance>): TaskModel[] => {
  const models: TaskModel[] = [];

  getLoadedOrUndefined(tasks)?.forEach((task) => {
    const model = mapToTaskModel(task);
    if (model) {
      models.push(model);
    }
  });

  return models;
};

export const mapToBoardModel = (board: BoardInstance): BoardModel => {
  return {
    tasks: mapToTaskModels(board.tasks),
    currentTaskId: board.activeTask?.$jazz.id ?? null,
  };
};

export type ParticipantModel = {
  name?: string;
  madeAt: Date;
  sessionId: string;
  active: boolean;
};

export const mapToCursorModel = (cursors: MaybeLoaded<PartipicantsFeedInstance>) => {
  const loadedCursors = getLoadedOrUndefined(cursors);
  const entries = Object.entries(loadedCursors?.perSession ?? {});
  return entries
    .map(
      ([sessionId, participant]): ParticipantModel => ({
        madeAt: participant.madeAt,
        name: getLoadedOrUndefined(participant.by?.profile)?.name,
        sessionId,
        active: participant.value.online,
      }),
    )
    .filter((participant) => participant.active);
};
