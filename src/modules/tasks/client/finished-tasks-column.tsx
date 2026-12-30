import { type Component, createMemo, createProjection, For, Show } from "solid-js";
import { m } from "~/paraglide/messages.js";
import { DONE_TASK_STATUS } from "~/modules/tasks/contract";
import { createSubscribeAllStore } from "~/integrations/jazz/create-subscribe-all-store";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, type ParticipantInstance } from "~/integrations/jazz/app";
import { Button } from "~/ui/button/button";
import { ArrowLeftIcon } from "~/ui/icons/arrow-left-icon";
import { useBoardContext } from "~/modules/boards/client/contexts/board-context";
import { useParticipantsContext } from "~/modules/participants/client/contexts/participants-context";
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

const createFinishedTasksStore = () => {
  const board = useBoardContext();

  return createSubscribeAllStore(() => {
    const resolvedBoard = board();
    const activeTaskId = resolvedBoard.activeTaskId;
    const idFilter = activeTaskId ? ({ id: { ne: activeTaskId } } as const) : {};
    return app.tasks
      .where({ status: DONE_TASK_STATUS, boardId: resolvedBoard.id, ...idFilter })
      .include({ votesViaTask: true });
  });
};

type FinishedTaskModel = ReturnType<typeof createFinishedTasksStore>[0];

export const FinishedTasksColumn: Component = () => {
  const tasks = createFinishedTasksStore();

  return (
    <div>
      <TaskList>
        <For each={tasks}>{(task) => <FinishedTaskListItem task={task} />}</For>
      </TaskList>
    </div>
  );
};

type FinishedTaskListItemProps = {
  task: FinishedTaskModel;
};

const FinishedTaskListItem: Component<FinishedTaskListItemProps> = (props) => {
  const jazz = useJazzContext();
  const board = useBoardContext();
  const participants = useParticipantsContext();

  const participantsMap = createProjection<Record<string, ParticipantInstance>>((draft) => {
    participants.forEach((participant) => {
      draft[participant.id] = participant;
    });
  }, {});

  const onRetakeClick = () => {
    jazz().update(app.boards, board().id, { activeTaskId: props.task.id });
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
        <For each={props.task.votesViaTask}>
          {(vote) => <VoteListItem participantsMap={participantsMap} vote={vote} />}
        </For>
      </VoteList>
      <TaskRowFooter>
        <Button onClick={onRetakeClick} disabled={Boolean(board().activeTaskId)} type="button">
          <ArrowLeftIcon class="size-4" />
          {m.tasks_voting_retake()}
        </Button>
      </TaskRowFooter>
    </TaskListRow>
  );
};

type VoteListItemProps = {
  vote: FinishedTaskModel["votesViaTask"][0];
  participantsMap: Record<string, ParticipantInstance>;
};

const VoteListItem: Component<VoteListItemProps> = (props) => {
  const participantMemo = createMemo<ParticipantInstance | undefined>(
    () => props.participantsMap[props.vote.participantId],
  );

  return (
    <Show when={participantMemo()}>
      {(participant) => (
        <VoteListRow>
          <VoteParticipantColumn participant={participant()} />
          <VoteValueColumn vote={props.vote} />
        </VoteListRow>
      )}
    </Show>
  );
};
