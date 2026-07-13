import { Component, createMemo, createProjection, For, Show } from "solid-js";
import { useI18n } from "~/integrations/i18n";
import { DONE_TASK_STATUS } from "~/integrations/jazz/constants";
import { createSubscribeAllStore } from "~/integrations/jazz/create-subscribe-all-store";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, ParticipantInstance } from "~/integrations/jazz/schema";
import { Button } from "~/ui/button/button";
import { ArrowLeftIcon } from "~/ui/icons/arrow-left-icon";
import { InfoRowContainer, InfoRowItem } from "~/ui/info-row/info-row";
import { List, ListColumn, ListRow } from "~/ui/list/list";
import { useBoardContext } from "./contexts/board-context";
import { useParticipantsContext } from "./contexts/participants-context";
import { TaskActionMenu } from "./task-action-menu";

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
      <List>
        <For each={tasks}>{(task) => <FinishedTaskListItem task={task} />}</For>
      </List>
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
    <ListRow>
      <div class="flex flex-col gap-4">
        <h3 class="text-lg font-semibold">{t("tasks.tasks.task")}</h3>
        <InfoRowContainer>
          <InfoRowItem name={t("tasks.fields.text")} value={props.task.text} />
          <InfoRowItem name={t("tasks.fields.estimate")} value={`${props.task.estimate}`} />
        </InfoRowContainer>
        <h3 class="text-lg font-semibold">{t("tasks.voting.votes")}</h3>
        <List>
          <For each={props.task.votesViaTask}>
            {(vote) => <VoteListItem participantsMap={participantsMap} vote={vote} />}
          </For>
        </List>
        <div class="flex gap-2">
          <Button onClick={onRetakeClick} disabled={Boolean(board().activeTaskId)} type="button">
            <ArrowLeftIcon class="size-4" />
            {t("tasks.voting.retake")}
          </Button>
        </div>
      </div>
      <TaskActionMenu task={props.task} />
    </ListRow>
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
        <ListRow>
          <ListColumn grow class="font-semibold">
            {participant().name}
          </ListColumn>
          <ListColumn class="text-lg">{props.vote.vote}</ListColumn>
        </ListRow>
      )}
    </Show>
  );
};
