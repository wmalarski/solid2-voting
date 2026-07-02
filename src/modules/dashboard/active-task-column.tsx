import { ComponentProps } from "@solidjs/web";
import { decode } from "decode-formdata";
import { Component, createMemo, createProjection, createUniqueId, For, Show } from "solid-js";
import * as v from "valibot";
import { useI18n } from "~/integrations/i18n";
import { useSessionOrThrow } from "~/integrations/jazz/auth-provider";
import { DONE_TASK_STATUS, TODO_TASK_STATUS } from "~/integrations/jazz/constants";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app, ParticipantInstance, VoteInstance } from "~/integrations/jazz/schema";
import { AlertDialog } from "~/ui/alert-dialog/alert-dialog";
import { Button } from "~/ui/button/button";
import { DialogTrigger } from "~/ui/dialog/dialog";
import { ArrowLeftIcon } from "~/ui/icons/arrow-left-icon";
import { CheckCircleIcon } from "~/ui/icons/check-circle-icon";
import { List, ListRow } from "~/ui/list/list";
import { ToggleButton, ToggleButtonGroup } from "~/ui/toggle-button/toggle-button";
import { ActiveTaskProvider, useActiveTaskContext } from "./contexts/active-task-context";
import { useBoardContext } from "./contexts/board-context";
import { useParticipantsContext } from "./contexts/participants-context";
import { useVotesContext, VotesProvider } from "./contexts/votes-context";
import { TaskActionMenu } from "./task-action-menu";

export const ActiveTaskColumn: Component = () => {
  const board = useBoardContext();

  return (
    <div>
      <Show when={board().activeTaskId}>
        <ActiveTaskProvider>
          <VotesProvider>
            <ActiveTaskTaskActionMenu />
            <VotingForm />
            <ParticipantsList />
            <MoveToReadyDialog />
            <ShowVotesButton />
          </VotesProvider>
        </ActiveTaskProvider>
      </Show>
    </div>
  );
};

const ActiveTaskTaskActionMenu: Component = () => {
  const activeTask = useActiveTaskContext();

  return <TaskActionMenu task={activeTask()} />;
};

const fibonacciSequence = [0, 1, 2, 3, 5, 8, 13, 20];

const VotingForm: Component = () => {
  const jazz = useJazzContext();
  const session = useSessionOrThrow();
  const activeTask = useActiveTaskContext();

  const votes = useVotesContext();

  const userVote = createMemo(() => {
    const userId = session().user_id;
    return votes.find((vote) => vote.userId === userId);
  });

  const onChange: ComponentProps<"form">["onChange"] = async (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const parsed = v.safeParse(
      v.object({ vote: v.number() }),
      decode(formData, { numbers: ["vote"] }),
    );

    if (!parsed.success) {
      return;
    }

    const userId = session().user_id;
    const taskId = activeTask().id;
    const db = jazz();

    const vote = userVote();

    if (vote) {
      db.update(app.votes, vote.id, { vote: parsed.output.vote });
      return;
    }

    db.insert(app.votes, { taskId, userId, vote: parsed.output.vote });
  };

  return (
    <form onChange={onChange}>
      <ToggleButtonGroup>
        <For each={fibonacciSequence}>
          {(value) => (
            <ToggleButton
              checked={userVote()?.vote === value}
              value={value}
              name="vote"
              aria-label={String(value)}
            />
          )}
        </For>
      </ToggleButtonGroup>
    </form>
  );
};

const ParticipantsList: Component = () => {
  const votes = useVotesContext();
  const participants = useParticipantsContext();

  const votesMap = createProjection<Record<string, VoteInstance>>((draft) => {
    votes.forEach((vote) => {
      draft[vote.userId] = vote;
    });
  }, {});

  return (
    <List>
      <For each={participants}>
        {(participant) => <ParticipantsListItem votesMap={votesMap} participant={participant} />}
      </For>
    </List>
  );
};

type ParticipantsListItemProps = {
  participant: ParticipantInstance;
  votesMap: Record<string, VoteInstance>;
};

const ParticipantsListItem: Component<ParticipantsListItemProps> = (props) => {
  const activeTask = useActiveTaskContext();

  const vote = createMemo(() => props.votesMap[props.participant.userId]);

  return (
    <ListRow>
      <pre>{JSON.stringify({ participant: props.participant, vote }, null, 2)}</pre>
      <Show
        when={activeTask().status === TODO_TASK_STATUS}
        fallback={<pre>{JSON.stringify(vote().vote)}</pre>}
      >
        <CheckCircleIcon />
      </Show>
    </ListRow>
  );
};

const MoveToReadyDialog: Component = () => {
  const { t } = useI18n();

  const jazz = useJazzContext();
  const activeTask = useActiveTaskContext();

  const dialogId = createUniqueId();

  const onSave = () => {
    const resolvedActiveTask = activeTask();
    jazz().transaction((tx) => {
      tx.update(app.boards, resolvedActiveTask.boardId, { activeTaskId: null });
      tx.update(app.tasks, resolvedActiveTask.id, { status: TODO_TASK_STATUS });
    });
  };

  return (
    <>
      <DialogTrigger color="primary" for={dialogId}>
        <ArrowLeftIcon class="size-4" />
        {t("tasks.forms.moveToReady")}
      </DialogTrigger>
      <AlertDialog
        description={t("common.confirm")}
        dialogId={dialogId}
        onSave={onSave}
        title={t("tasks.forms.moveToReady")}
        submitColor="warning"
        submitLabel={t("common.save")}
      />
    </>
  );
};

const ShowVotesButton: Component = () => {
  const { t } = useI18n();

  const jazz = useJazzContext();
  const activeTask = useActiveTaskContext();

  const onShowClick = () => {
    const resolvedActiveTask = activeTask();
    jazz().update(app.tasks, resolvedActiveTask.id, { status: DONE_TASK_STATUS });
  };

  return (
    <Button type="button" onClick={onShowClick}>
      {t("tasks.voting.show")}
    </Button>
  );
};
