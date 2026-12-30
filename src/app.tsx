import { Errored, Loading, type Component } from "solid-js";

import { JazzProvider } from "./integrations/jazz/provider";
import { Dashboard } from "./modules/dashboard/dashboard";
import { ErrorFallback } from "./modules/fallbacks/error-fallback";
import { LoadingFallback } from "./modules/fallbacks/loading-fallback";

export const App: Component = () => {
  return (
    <Errored fallback={ErrorFallback}>
      <Loading fallback={<LoadingFallback />}>
        <JazzProvider>
          <Dashboard />
        </JazzProvider>
      </Loading>
    </Errored>
  );
};
