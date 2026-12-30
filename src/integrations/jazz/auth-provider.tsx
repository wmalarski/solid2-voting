import type { JazzUser } from "jazz-tools/client";
import { createMemo } from "solid-js";
import { useJazzSnapshot } from "./provider";

export const useSessionOrThrow = () => {
  const snapshot = useJazzSnapshot();

  return createMemo<JazzUser>(() => {
    const user = snapshot().user;

    if (!user) {
      throw new Error("Session is not defined");
    }

    return user;
  });
};
