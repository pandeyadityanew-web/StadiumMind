import React from "react";

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  badge?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

export function MetricCard({ title, value, subtitle, badge, children, className = "" }: MetricCardProps) {
  return (
    <section className={`glass-card p-5 rounded-3xl flex flex-col justify-between space-y-3 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[11px] text-neutral-400 uppercase tracking-widest font-mono">{title}</h3>
          {subtitle && <p className="text-xs text-neutral-500 mt-0.5">{subtitle}</p>}
        </div>
        {badge}
      </div>
      <div className="text-3xl font-outfit font-black text-white tracking-tight">{value}</div>
      {children}
    </section>
  );
}
