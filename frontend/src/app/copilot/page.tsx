import { AuthGate } from "@/components/ui/AuthGate";
import { AppShell } from "@/components/ui/AppShell";
import { FanCopilotView } from "@/components/features/FanCopilotView";

export default function CopilotPage() {
  return (
    <AuthGate>
      <AppShell>
        <FanCopilotView />
      </AppShell>
    </AuthGate>
  );
}
