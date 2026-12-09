import { AuthGate } from "@/components/ui/AuthGate";
import { AppShell } from "@/components/ui/AppShell";
import { SimulatorView } from "@/components/features/SimulatorView";

export default function SimulatorPage() {
  return (
    <AuthGate>
      <AppShell>
        <SimulatorView />
      </AppShell>
    </AuthGate>
  );
}
