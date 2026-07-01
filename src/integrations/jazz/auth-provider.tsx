import {
  createContext,
  createEffect,
  createMemo,
  createSignal,
  useContext,
  type Component,
  type ParentProps,
} from "solid-js";
import { useJazzContext } from "./provider";

const createAuthContext = () => {
  const jazz = useJazzContext();

  const [authState, setAuthState] = createSignal(() => jazz().getAuthState());

  createEffect(
    () => ({ db: jazz() }),
    ({ db }) => db.onAuthChanged(setAuthState),
  );

  return authState;
};

const AuthContext = createContext<ReturnType<typeof createAuthContext>>();

export const AuthProvider: Component<ParentProps> = (props) => {
  const context = createAuthContext();
  return <AuthContext value={context}>{props.children}</AuthContext>;
};

export const useAuthContext = () => {
  return useContext(AuthContext);
};

export const useSessionOrThrow = () => {
  const context = useContext(AuthContext);

  return createMemo(() => {
    const resolved = context();

    if (!resolved.session) {
      throw new Error("Session is not defined");
    }

    return resolved.session;
  });
};
