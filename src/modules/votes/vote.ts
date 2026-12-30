export const FIBONACCI_SEQUENCE = [0, 1, 2, 3, 5, 8, 13, 20] as const;

export type Vote = {
  id: string;
  taskId: string;
  participantId: string;
  vote: number;
};
