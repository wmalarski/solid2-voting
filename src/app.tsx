import { Errored, type Component } from "solid-js";

import { I18nContextProvider } from "./integrations/i18n";
import { Dashboard } from "./modules/dashboard/dashboard";
import { ErrorFallback } from "./modules/fallbacks/error-fallback";

export const App: Component = () => {
  return (
    <I18nContextProvider>
      <Errored fallback={ErrorFallback}>
        <Dashboard />
      </Errored>
    </I18nContextProvider>
  );
};
