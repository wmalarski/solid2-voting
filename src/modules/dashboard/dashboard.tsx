import { Show, type Component } from "solid-js";
import { useI18n } from "~/integrations/i18n";
import { Button } from "~/ui/button/button";
import { BoardsList } from "./boards-list";
import { BoardIdProvider, useBoardIdContext } from "./contexts/board-id-context";
import { CurrentTaskColumn } from "./current-task-column";
import { FinishedTasksColumn } from "./finished-tasks-column";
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
      <TasksGrid />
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
      <div class="grid grid-cols-3">
        <ReadyTasksColumn />
        <CurrentTaskColumn />
        <FinishedTasksColumn />
      </div>
    </div>
  );
};
