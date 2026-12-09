import { AuthGate } from "@/components/ui/AuthGate";
import { AppShell } from "@/components/ui/AppShell";
import { ReportsView } from "@/components/features/ReportsView";

export default function ReportsPage() {
  return (
    <AuthGate>
      <AppShell>
        <ReportsView />
      </AppShell>
    </AuthGate>
  );
}
