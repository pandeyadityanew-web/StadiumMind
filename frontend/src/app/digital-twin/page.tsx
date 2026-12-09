import { AuthGate } from "@/components/ui/AuthGate";
import { AppShell } from "@/components/ui/AppShell";
import { DigitalTwinView } from "@/components/features/DigitalTwinView";

export default function DigitalTwinPage() {
  return (
    <AuthGate>
      <AppShell>
        <DigitalTwinView />
      </AppShell>
    </AuthGate>
  );
}
