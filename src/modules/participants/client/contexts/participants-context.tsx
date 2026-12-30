import {
  type Component,
  createContext,
  createEffect,
  createMemo,
  type ParentProps,
  useContext,
} from "solid-js";
import { useSessionOrThrow } from "~/integrations/jazz/auth-provider";
import { createSubscribeAllStore } from "~/integrations/jazz/create-subscribe-all-store";
import { useJazzContext } from "~/integrations/jazz/provider";
import { app } from "~/integrations/jazz/app";
import { useBoardContext } from "~/modules/boards/client/contexts/board-context";

const PARTICIPANT_PUSH_INTERVAL_MS = 60_000;

const createParticipantsContext = () => {
  const board = useBoardContext();

  const participants = createSubscribeAllStore(() =>
    app.participants.where({ boardId: board().id }),
  );

  return participants;
};

const ParticipantsContext = createContext<ReturnType<typeof createParticipantsContext>>();

export const ParticipantsProvider: Component<ParentProps> = (props) => {
  const value = createParticipantsContext();

  return (
    <ParticipantsContext value={value}>
      <ParticipantsPush>{props.children}</ParticipantsPush>
    </ParticipantsContext>
  );
};

export const useParticipantsContext = () => {
  return useContext(ParticipantsContext);
};

export const useCurrentParticipant = () => {
  const participants = useParticipantsContext();
  const session = useSessionOrThrow();

  return createMemo(() => {
    const currentUserId = session().accountId;
    const result = participants.find((participant) => participant.userId === currentUserId);
    if (!result) {
      throw new Error("Participant is not defined");
    }
    return result;
  });
};

const ParticipantsPush: Component<ParentProps> = (props) => {
  const jazz = useJazzContext();

  const activeParticipant = useCurrentParticipant();

  createEffect(
    () => ({ db: jazz(), currentParticipant: activeParticipant() }),
    ({ db, currentParticipant }) => {
      const interval = setInterval(() => {
        db.update(app.participants, currentParticipant.id, { lastActive: new Date() });
      }, PARTICIPANT_PUSH_INTERVAL_MS);

      return () => clearInterval(interval);
    },
  );

  return <>{props.children}</>;
};
