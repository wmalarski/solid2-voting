import {
  type Component,
  createContext,
  createMemo,
  Errored,
  Loading,
  type ParentProps,
  Show,
  useContext,
} from "solid-js";
import * as v from "valibot";
import { apiRequest } from "~/integrations/api-client";
import { ErrorFallback } from "~/modules/fallbacks/client/error-fallback";
import { LoadingFallback } from "~/modules/fallbacks/client/loading-fallback";

const sessionResponseSchema = v.object({
  userId: v.string(),
});

const createSession = () => {
  return createMemo(
    async () => {
      const result = await apiRequest("/api/session", sessionResponseSchema, { method: "POST" });
      return result.userId;
    },
    { name: "session" },
  );
};

const SessionContext = createContext<ReturnType<typeof createSession>>();

export const SessionProvider: Component<ParentProps> = (props) => {
  const userId = createSession();

  return (
    <Errored fallback={ErrorFallback}>
      <Loading fallback={<LoadingFallback />}>
        <SessionContext value={userId}>
          <Show when={userId()}>{props.children}</Show>
        </SessionContext>
      </Loading>
    </Errored>
  );
};

export const useSession = () => {
  return useContext(SessionContext);
};
