export const USER_ID = "22222222-2222-4222-8222-222222222222";

export function sessionMock(overrides: Partial<{ userId: string }> = {}): { userId: string } {
  return {
    userId: USER_ID,
    ...overrides,
  };
}
