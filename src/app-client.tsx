import { JazzProvider } from "./integrations/jazz/provider";
import { Dashboard } from "./modules/boards/client/dashboard";

export default function AppClient() {
  return (
    <JazzProvider>
      <Dashboard />
    </JazzProvider>
  );
}
