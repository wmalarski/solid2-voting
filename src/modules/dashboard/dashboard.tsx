import { createEffect, Loading, Show, type Component } from "solid-js";
import { useI18n } from "~/integrations/i18n";
import { useSessionOrThrow } from "~/integrations/jazz/auth-provider";
import { PARTICIPANT_PUSH_INTERVAL_MS } from "~/integrations/jazz/constants";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app } from "~/integrations/jazz/schema";
import { Button } from "~/ui/button/button";
import { BoardsList } from "./boards-list";
import { BoardProvider } from "./contexts/board-context";
import { BoardIdProvider, useBoardIdContext, useBoardIdOrThrow } from "./contexts/board-id-context";
import { CurrentTaskColumn } from "./current-task-column";
import { FinishedTasksColumn } from "./finished-tasks-column";
import { ParticipantsPresenceBar } from "./participants-presence-bar";
import { ReadyTasksColumn } from "./ready-tasks-column";

export const Dashboard: Component = () => {
  return (
    <BoardIdProvider>
      <Router />
    </BoardIdProvider>
  );
};

const Router: Component = () => {
  const [boardId] = useBoardIdContext();

  return (
    <Show when={boardId()} fallback={<BoardsList />}>
      <Loading fallback="Router">
        <BoardProvider>
          <TasksGrid />
        </BoardProvider>
      </Loading>
    </Show>
  );
};

const TasksGrid: Component = () => {
  const { t } = useI18n();

  createParticipantsPush();

  const [_boardId, { setBoard }] = useBoardIdContext();

  const onBackClick = () => {
    setBoard(null);
  };

  return (
    <div>
      <Button type="button" onClick={onBackClick}>
        {t("common.cancel")}
      </Button>
      <ParticipantsPresenceBar />
      <div class="grid grid-cols-3">
        <ReadyTasksColumn />
        <CurrentTaskColumn />
        <FinishedTasksColumn />
      </div>
    </div>
  );
};

const createParticipantsPush = () => {
  const jazz = useJazzContext();
  const session = useSessionOrThrow();
  const boardId = useBoardIdOrThrow();

  createEffect(
    () => ({ db: jazz(), boardId: boardId(), session: session() }),
    ({ boardId, db, session }) => {
      const interval = setInterval(async () => {
        console.log("[INTERVAL]");

        await db.transaction(async (tx) => {
          const participant = await tx.one(
            app.participants.where({ boardId, userId: session.user_id }),
          );

          console.log("[INTERVAL]", participant);

          if (participant) {
            tx.update(app.participants, participant.id, { lastActive: new Date() });
          }
        });
      }, PARTICIPANT_PUSH_INTERVAL_MS);

      return () => clearInterval(interval);
    },
  );
};
