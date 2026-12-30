import { useNavigate, useParams } from "@solidjs/router";
import { type Component, Show } from "solid-js";
import { m } from "~/paraglide/messages.js";
import { ActiveTaskColumn } from "~/modules/tasks/client/active-task-column";
import { FinishedTasksColumn } from "~/modules/tasks/client/finished-tasks-column";
import { ParticipantsProvider } from "~/modules/participants/client/contexts/participants-context";
import { ParticipantsPresenceBar } from "~/modules/participants/client/participants-presence-bar";
import { ReadyTasksColumn } from "~/modules/tasks/client/ready-tasks-column";
import { Alert, AlertIcon } from "~/ui/alert/alert";
import { Button } from "~/ui/button/button";
import { BoardProvider, useBoardContext, useBoardStore } from "./contexts/board-context";

export const BoardRoute: Component = () => {
  const params = useParams<{ boardId: string }>();

  return (
    <Show when={params.boardId} keyed>
      {(boardId) => (
        <BoardProvider boardId={boardId}>
          <ParticipantsProvider>
            <TasksGrid />
          </ParticipantsProvider>
        </BoardProvider>
      )}
    </Show>
  );
};

const TasksGrid: Component = () => {
  const navigate = useNavigate();
  const board = useBoardContext();
  const store = useBoardStore();

  const connectionMessage = () => {
    switch (store.state.status) {
      case "loading":
      case "connecting":
        return m.connection_connecting();
      case "reconnecting":
        return m.connection_reconnecting();
      case "connected":
      case "error":
      case "deleted":
        return null;
    }
  };

  return (
    <div>
      <header class="flex items-center gap-4 p-4">
        <Button type="button" onClick={() => navigate("/")}>
          {m.boards_back()}
        </Button>
        <h1 class="text-xl font-semibold">{board().title}</h1>
      </header>
      <Show when={connectionMessage()}>
        {(message) => (
          <Alert color="warning" class="mx-4">
            <AlertIcon variant="warning" />
            <span>{message()}</span>
          </Alert>
        )}
      </Show>
      <Show when={store.state.actionError}>
        {(error) => (
          <Alert color="error" class="mx-4">
            <AlertIcon variant="error" />
            <span>{error()}</span>
          </Alert>
        )}
      </Show>
      <ParticipantsPresenceBar />
      <div class="grid grid-cols-3 gap-4 p-4">
        <ReadyTasksColumn />
        <ActiveTaskColumn />
        <FinishedTasksColumn />
      </div>
    </div>
  );
};
