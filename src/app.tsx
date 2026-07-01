import { Errored, Loading, type Component } from "solid-js";

import { I18nContextProvider } from "./integrations/i18n";
import { AuthProvider } from "./integrations/jazz/auth-provider";
import { JazzProvider } from "./integrations/jazz/provider";
import { Dashboard } from "./modules/dashboard/dashboard";
import { ErrorFallback } from "./modules/fallbacks/error-fallback";
import { LoadingFallback } from "./modules/fallbacks/loading-fallback";

export const App: Component = () => {
  return (
    <I18nContextProvider>
      <Errored fallback={ErrorFallback}>
        <Loading fallback={<LoadingFallback />}>
          <JazzProvider>
            <AuthProvider>
              <Dashboard />
            </AuthProvider>
          </JazzProvider>
        </Loading>
      </Errored>
    </I18nContextProvider>
  );
};
