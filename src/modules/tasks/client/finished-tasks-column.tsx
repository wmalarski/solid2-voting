import { type Component, createMemo, For, Show, useContext } from "solid-js";
import { m } from "~/paraglide/messages.js";
import { BoardContext, BoardStoreContext } from "~/modules/boards/client/contexts/board-context";
import type { Participant } from "~/modules/participants/contract";
import { ParticipantsContext } from "~/modules/participants/client/contexts/participants-context";
import type { Vote } from "~/modules/votes/contract";
import { Button } from "~/ui/button/button";
import { ArrowLeftIcon } from "~/ui/icons/arrow-left-icon";
import type { Task } from "../contract";
import { TaskActionMenu } from "./task-action-menu";
import {
  TaskList,
  TaskListRow,
  TaskRowFooter,
  TaskRowHeader,
  TaskRowInformations,
  TaskRowTitle,
} from "./task-list-primitives";
import {
  VoteList,
  VoteListRow,
  VoteParticipantColumn,
  VoteValueColumn,
} from "~/modules/votes/client/vote-list-primitives";

export const FinishedTasksColumn: Component = () => {
  const store = useContext(BoardStoreContext);
  const participants = useContext(ParticipantsContext);

  const participantsMap = createMemo(
    () => {
      const map = new Map<string, Participant>();
      for (const participant of participants()) {
        map.set(participant.id, participant);
      }
      return map;
    },
    { name: "participantsMap" },
  );

  return (
    <div>
      <TaskList>
        <For each={store.finishedTasks}>
          {(task) => <FinishedTaskListItem task={task} participants={participantsMap()} />}
        </For>
      </TaskList>
    </div>
  );
};

type FinishedTaskListItemProps = {
  task: Task;
  participants: Map<string, Participant>;
};

const FinishedTaskListItem: Component<FinishedTaskListItemProps> = (props) => {
  const store = useContext(BoardStoreContext);
  const board = useContext(BoardContext);
  const taskVotes = createMemo(() => store.votesForTask(props.task.id), {
    name: "taskVotes",
  });

  const onRetakeClick = () => {
    void store.retakeTask(props.task.id);
  };

  return (
    <TaskListRow>
      <TaskRowHeader>
        <TaskRowTitle />
        <TaskActionMenu task={props.task} />
      </TaskRowHeader>
      <TaskRowInformations task={props.task} />
      <h4 class="text-lg font-semibold">{m.tasks_voting_votes()}</h4>
      <VoteList>
        <For each={taskVotes()}>
          {(vote) => <VoteListItem participants={props.participants} vote={vote} />}
        </For>
      </VoteList>
      <TaskRowFooter>
        <Button
          onClick={onRetakeClick}
          disabled={Boolean(board()?.activeTaskId) || !store.canMutate()}
          type="button"
        >
          <ArrowLeftIcon class="size-4" />
          {m.tasks_voting_retake()}
        </Button>
      </TaskRowFooter>
    </TaskListRow>
  );
};

type VoteListItemProps = {
  vote: Vote;
  participants: Map<string, Participant>;
};

const VoteListItem: Component<VoteListItemProps> = (props) => {
  const participant = createMemo(() => props.participants.get(props.vote.participantId), {
    name: "voteParticipant",
  });

  return (
    <Show when={participant()}>
      {(resolvedParticipant) => (
        <VoteListRow>
          <VoteParticipantColumn participant={resolvedParticipant()} />
          <VoteValueColumn vote={props.vote} />
        </VoteListRow>
      )}
    </Show>
  );
};
