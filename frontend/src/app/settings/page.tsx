import { AuthGate } from "@/components/ui/AuthGate";
import { AppShell } from "@/components/ui/AppShell";
import { SettingsView } from "@/components/features/SettingsView";

export default function SettingsPage() {
  return (
    <AuthGate>
      <AppShell>
        <SettingsView />
      </AppShell>
    </AuthGate>
  );
}
