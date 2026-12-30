import { clientOnly } from "@solidjs/web";
import { Errored, Loading } from "solid-js";
import { ErrorFallback } from "./modules/fallbacks/client/error-fallback";
import { LoadingFallback } from "./modules/fallbacks/client/loading-fallback";
import "./index.css";

// `import.meta.env.SSR` is folded at build time so the client-only Jazz graph
// is not included in the Worker bundle.
const ClientApp = clientOnly(() =>
  import.meta.env.SSR
    ? Promise.reject(new Error("ClientApp is client-only"))
    : import("./app-client"),
);

export default function App() {
  return (
    <Errored fallback={ErrorFallback}>
      <Loading fallback={<LoadingFallback />}>
        <ClientApp fallback={<LoadingFallback />} />
      </Loading>
    </Errored>
  );
}
