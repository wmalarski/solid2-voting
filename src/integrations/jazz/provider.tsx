import { BrowserAuthSecretStore, createDb } from "jazz-tools";
import {
  createContext,
  createMemo,
  onCleanup,
  useContext,
  type Component,
  type ParentProps,
} from "solid-js";

const createJazzContext = () => {
  // const context = new JazzBrowserContextManager<typeof BoardAccount>();

  const db = createMemo(async () => {
    const appId = "solid2-voting";
    const secret = await BrowserAuthSecretStore.getOrCreateSecret({ appId });
    // const apiKey = import.meta.env.VITE_JAZZ_API_KEY;
    // const serverUrl = `https://v2.sync.jazz.tools/?key=${apiKey}`;

    const db = await createDb({ appId, secret });

    return db;
  });

  onCleanup(async () => {
    await db().shutdown();
  });
  // const isLoaded = createMemo(async () => {
  //   const apiKey = import.meta.env.VITE_JAZZ_API_KEY;

  //   console.log("[context.createContext] start");

  //   await context.createContext({
  //     AccountSchema: BoardAccount,
  //     sync: { peer: `wss://cloud.jazz.tools?key=${apiKey}` },
  //   });

  //   console.log("[context.createContext] end");

  //   return true;
  // });

  // const account = createMemo(() => {
  //   console.log("[account]");

  //   const isLoadedResolved = isLoaded();

  //   console.log("[account]", { isLoadedResolved });

  //   if (!isLoadedResolved) {
  //     return null;
  //   }

  //   const currentValue = context.getCurrentValue();

  //   console.log("[account]", { currentValue, inv: currentValue && "me" in currentValue });

  //   if (!currentValue || !("me" in currentValue)) {
  //     throw new Error("Error");
  //   }

  //   const id = currentValue.me.$jazz.id;

  //   console.log("[account]", { id });

  //   return createJazzResourceSubscription(() => ({
  //     id,
  //     key: "PROVIDER",
  //     options: { resolve: { profile: true, root: false } },
  //     schema: BoardAccount,
  //   }));
  // });

  return {
    // get account() {
    //   return account()?.();
    // },
    // context,
    get db() {
      return db();
    },
  };
};

const JazzContext = createContext<ReturnType<typeof createJazzContext>>();

export const JazzProvider: Component<ParentProps> = (props) => {
  const contextManager = createJazzContext();

  return <JazzContext value={contextManager}>{props.children}</JazzContext>;
};

export const useJazzContext = () => {
  return useContext(JazzContext);
};

// export const useJazzAccount = () => {
//   const value = useContext(JazzContext);
//   return createMemo(() => {
//     const account = value?.account;
//     if (!account) {
//       throw new Error("JazzContext not defined");
//     }
//     return account;
//   });
// };

// export const WithJazz: Component<ParentProps> = (props) => {
//   const context = useJazzContext();
//   return <Show when={context.account?.root.$isLoaded}>{props.children}</Show>;
// };
