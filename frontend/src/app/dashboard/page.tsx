import { AuthGate } from "@/components/ui/AuthGate";
import { AppShell } from "@/components/ui/AppShell";
import { CommandCenterView } from "@/components/features/CommandCenterView";

export default function DashboardPage() {
  return (
    <AuthGate>
      <AppShell>
        <CommandCenterView />
      </AppShell>
    </AuthGate>
  );
}
