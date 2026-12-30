import {
  type Accessor,
  type Component,
  createContext,
  createMemo,
  type ParentProps,
  useContext,
} from "solid-js";
import { useSession } from "~/modules/session/client/session-context";
import { useBoardStore } from "~/modules/boards/client/contexts/board-context";
import type { Participant } from "../../contract";

const createParticipantsContext = () => {
  const store = useBoardStore();

  return () => store.state.participants;
};

const ParticipantsContext = createContext<Accessor<Participant[]>>();

export const ParticipantsProvider: Component<ParentProps> = (props) => {
  const value = createParticipantsContext();

  return <ParticipantsContext value={value}>{props.children}</ParticipantsContext>;
};

export const useParticipantsContext = () => {
  return useContext(ParticipantsContext);
};

export const useCurrentParticipant = () => {
  const participants = useParticipantsContext();
  const userId = useSession();

  return createMemo(
    () => {
      const currentUserId = userId();
      const result = participants().find((participant) => participant.userId === currentUserId);
      if (!result) {
        throw new Error("Participant is not defined");
      }
      return result;
    },
    { name: "currentParticipant" },
  );
};
