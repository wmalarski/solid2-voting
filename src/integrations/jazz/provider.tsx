import {
  startJazzClient,
  type JazzClient,
  type JazzClientConfig,
  type JazzSession,
  type JazzSessionSnapshot,
} from "jazz-tools/client";
import {
  type Accessor,
  type Component,
  createContext,
  createSignal,
  Match,
  onSettled,
  type ParentProps,
  Switch,
  useContext,
} from "solid-js";
import { LoadingFallback } from "~/modules/fallbacks/client/loading-fallback";

const config: JazzClientConfig = {
  serverUrl: null,
  client: () => import("jazz-tools/local-first"),
};

type JazzContextValue = {
  session: JazzSession<JazzClient>;
  snapshot: Accessor<JazzSessionSnapshot<JazzClient>>;
};

const JazzContext = createContext<JazzContextValue>();

export const JazzProvider: Component<ParentProps> = (props) => {
  const session = startJazzClient(config);
  const [snapshot, setSnapshot] = createSignal(session.getSnapshot());
  const unsubscribe = session.subscribe(() => {
    setSnapshot(session.getSnapshot());
  });

  onSettled(() => {
    return () => {
      unsubscribe();
      void session.close();
    };
  });

  return (
    <JazzContext value={{ session, snapshot }}>
      <Switch fallback={<LoadingFallback />}>
        <Match when={snapshot().status === "ready" && snapshot().client}>{props.children}</Match>
        <Match when={snapshot().status === "signed-out"}>
          <button type="button" onClick={() => void session.createDeviceAccount()}>
            Continue
          </button>
        </Match>
        <Match when={snapshot().status === "error"}>
          <div role="alert">{snapshot().error?.message}</div>
          <button type="button" onClick={() => void session.retry()}>
            Retry
          </button>
        </Match>
      </Switch>
    </JazzContext>
  );
};

export const useJazzContext = () => {
  const { snapshot } = useContext(JazzContext);

  return () => {
    const db = snapshot().client?.db;

    if (!db) {
      throw new Error("Jazz client is not ready");
    }

    return db;
  };
};

export const useJazzSnapshot = () => {
  return useContext(JazzContext).snapshot;
};
