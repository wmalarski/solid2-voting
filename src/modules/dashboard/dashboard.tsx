import { Loading, Show, type Component } from "solid-js";
import { useI18n } from "~/integrations/i18n";
import { Button } from "~/ui/button/button";
import { ActiveTaskColumn } from "./active-task-column";
import { BoardsList } from "./boards-list";
import { BoardProvider } from "./contexts/board-context";
import { BoardIdProvider, useBoardIdContext } from "./contexts/board-id-context";
import { ParticipantsProvider } from "./contexts/participants-context";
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
          <ParticipantsProvider>
            <TasksGrid />
          </ParticipantsProvider>
        </BoardProvider>
      </Loading>
    </Show>
  );
};

const TasksGrid: Component = () => {
  const { t } = useI18n();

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
      <div class="grid grid-cols-3 gap-4 p-4">
        <ReadyTasksColumn />
        <ActiveTaskColumn />
        <FinishedTasksColumn />
      </div>
    </div>
  );
};
