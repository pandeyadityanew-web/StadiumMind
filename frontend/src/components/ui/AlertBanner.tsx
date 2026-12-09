import React from "react";
import { AlertTriangle, Info, ShieldAlert } from "lucide-react";

interface AlertBannerProps {
  title: string;
  message: string;
  severity?: "info" | "warning" | "error";
  action?: React.ReactNode;
}

export function AlertBanner({ title, message, severity = "info", action }: AlertBannerProps) {
  const styles = {
    info: "border-neonCyan/30 bg-neonCyan/5 text-neonCyan",
    warning: "border-neonYellow/30 bg-neonYellow/5 text-neonYellow",
    error: "border-neonRed/40 bg-neonRed/10 text-neonRed",
  }[severity];

  const Icon = severity === "error" ? ShieldAlert : severity === "warning" ? AlertTriangle : Info;

  return (
    <div
      role="alert"
      className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${styles}`}
    >
      <div className="flex items-start gap-3">
        <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-xs font-outfit font-bold uppercase tracking-wider">{title}</p>
          <p className="text-xs text-neutral-300 font-light leading-relaxed">{message}</p>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
