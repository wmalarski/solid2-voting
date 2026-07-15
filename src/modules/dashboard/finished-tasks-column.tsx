import { Component, createMemo, createProjection, For, Show } from "solid-js";
import { useI18n } from "~/integrations/i18n";
import { DONE_TASK_STATUS } from "~/integrations/jazz/constants";
import { createSubscribeAllStore } from "~/integrations/jazz/create-subscribe-all-store";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, ParticipantInstance } from "~/integrations/jazz/schema";
import { Button } from "~/ui/button/button";
import { ArrowLeftIcon } from "~/ui/icons/arrow-left-icon";
import { ListColumn } from "~/ui/list/list";
import { useBoardContext } from "./contexts/board-context";
import { useParticipantsContext } from "./contexts/participants-context";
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
} from "./vote-list-primitives";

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
  const { t } = useI18n();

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
      <h4 class="text-lg font-semibold">{t("tasks.voting.votes")}</h4>
      <VoteList>
        <For each={props.task.votesViaTask}>
          {(vote) => <VoteListItem participantsMap={participantsMap} vote={vote} />}
        </For>
      </VoteList>
      <TaskRowFooter>
        <Button onClick={onRetakeClick} disabled={Boolean(board().activeTaskId)} type="button">
          <ArrowLeftIcon class="size-4" />
          {t("tasks.voting.retake")}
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
  const participant = createMemo<ParticipantInstance | undefined>(
    () => props.participantsMap[props.vote.participantId],
  );

  return (
    <Show when={participant()}>
      {(participant) => (
        <VoteListRow>
          <VoteParticipantColumn participant={participant()} />
          <VoteValueColumn vote={props.vote} />
          <ListColumn class="text-lg">{props.vote.vote}</ListColumn>
        </VoteListRow>
      )}
    </Show>
  );
};
