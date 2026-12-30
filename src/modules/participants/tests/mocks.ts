import { USER_ID } from "../../session/tests/mocks";
import type { Participant } from "../contract";
export const PARTICIPANT_ID = "33333333-3333-4333-8333-333333333333";

export function participantMock(overrides: Partial<Participant> = {}): Participant {
  return {
    id: PARTICIPANT_ID,
    userId: USER_ID,
    name: "Ada",
    lastActive: 1,
    online: false,
    ...overrides,
  };
}
