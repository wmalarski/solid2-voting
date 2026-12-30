import { PARTICIPANT_ID } from "../../participants/tests/mocks";
import { TASK_ID } from "../../tasks/tests/mocks";
import type { Vote } from "../contract";

export function voteMock(overrides: Partial<Vote> = {}): Vote {
  return {
    id: "55555555-5555-4555-8555-555555555555",
    taskId: TASK_ID,
    participantId: PARTICIPANT_ID,
    vote: 1,
    ...overrides,
  };
}
