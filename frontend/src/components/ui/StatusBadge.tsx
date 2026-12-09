import React from "react";

interface StatusBadgeProps {
  label: string;
  variant?: "nominal" | "warning" | "critical" | "info" | "neutral";
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<StatusBadgeProps["variant"]>, string> = {
  nominal: "bg-neonGreen/10 text-neonGreen border-neonGreen/25",
  warning: "bg-neonYellow/10 text-neonYellow border-neonYellow/25",
  critical: "bg-neonRed/15 text-neonRed border-neonRed/30",
  info: "bg-neonCyan/10 text-neonCyan border-neonCyan/25",
  neutral: "bg-white/5 text-neutral-300 border-white/10",
};

export function StatusBadge({ label, variant = "neutral", className = "" }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {label}
    </span>
  );
}
