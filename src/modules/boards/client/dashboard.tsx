import { Loading, Show, type Component } from "solid-js";
import { m } from "~/paraglide/messages.js";
import { Button } from "~/ui/button/button";
import { ActiveTaskColumn } from "~/modules/tasks/client/active-task-column";
import { BoardsList } from "./boards-list";
import { BoardProvider } from "./contexts/board-context";
import { BoardIdProvider, useBoardIdContext } from "./contexts/board-id-context";
import { ParticipantsProvider } from "~/modules/participants/client/contexts/participants-context";
import { FinishedTasksColumn } from "~/modules/tasks/client/finished-tasks-column";
import { ParticipantsPresenceBar } from "~/modules/participants/client/participants-presence-bar";
import { ReadyTasksColumn } from "~/modules/tasks/client/ready-tasks-column";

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
  const [, { setBoard }] = useBoardIdContext();

  const onBackClick = () => {
    setBoard(null);
  };

  return (
    <div>
      <Button type="button" onClick={onBackClick}>
        {m.common_cancel()}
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
