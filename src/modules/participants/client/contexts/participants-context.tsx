import {
  type Accessor,
  type Component,
  createContext,
  createMemo,
  type ParentProps,
  useContext,
} from "solid-js";
import { SessionContext } from "~/modules/session/client/session-context";
import { BoardStoreContext } from "~/modules/boards/client/contexts/board-context";
import type { Participant } from "../../contract";

const createParticipantsContext = () => {
  const store = useContext(BoardStoreContext);

  return () => store.state.participants;
};

export const ParticipantsContext = createContext<Accessor<Participant[]>>();

export const ParticipantsProvider: Component<ParentProps> = (props) => {
  const value = createParticipantsContext();

  return <ParticipantsContext value={value}>{props.children}</ParticipantsContext>;
};

export const useCurrentParticipant = () => {
  const participants = useContext(ParticipantsContext);
  const userId = useContext(SessionContext);

  return createMemo<Participant | null>(
    () => {
      const currentUserId = userId();
      return participants().find((participant) => participant.userId === currentUserId) ?? null;
    },
    { name: "currentParticipant" },
  );
};
