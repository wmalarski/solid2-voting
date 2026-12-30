import { JazzProvider } from "./integrations/jazz/provider";
import { Dashboard } from "./modules/dashboard/dashboard";

export default function AppClient() {
  return (
    <JazzProvider>
      <Dashboard />
    </JazzProvider>
  );
}
