import { AuthGate } from "@/components/ui/AuthGate";
import { AppShell } from "@/components/ui/AppShell";
import { EmergencyView } from "@/components/features/EmergencyView";

export default function EmergencyPage() {
  return (
    <AuthGate>
      <AppShell>
        <EmergencyView />
      </AppShell>
    </AuthGate>
  );
}
