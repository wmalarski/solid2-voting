import { SessionProvider } from "./modules/session/client/session-context";
import { Dashboard } from "./modules/boards/client/dashboard";

export default function AppClient() {
  return (
    <SessionProvider>
      <Dashboard />
    </SessionProvider>
  );
}
