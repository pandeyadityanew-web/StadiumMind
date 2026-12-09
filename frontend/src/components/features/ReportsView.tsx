"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ReportsSummary } from "@/types/stadium";

export function ReportsView() {
  const { token } = useAuth();
  const [report, setReport] = useState<ReportsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<ReportsSummary>("/api/v1/reports/generate", {
        method: "POST",
        token,
      });
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to aggregate operational reports.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const exportJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stadiummind-report-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ["Section", "Summary"],
      ["Crowd & Ingress", report.crowd_report],
      ["Volunteers", report.volunteer_report],
      ["Security & Incidents", report.security_report],
      ["Sustainability", report.sustainability_report],
      ["Organizer Health", report.organizer_report],
    ];
    const csv = rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stadiummind-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-outfit font-bold text-white">Operational Reports &amp; Aggregations</h1>
          <p className="text-xs text-neutral-400">
            Computed from persistent SQLite telemetry snapshots and incident ledger
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadReports}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Refresh
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!report}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white flex items-center gap-1.5 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" /> Export CSV
          </button>
          <button
            type="button"
            onClick={exportJson}
            disabled={!report}
            className="px-3.5 py-2 rounded-xl bg-neonCyan text-obsidian hover:bg-cyan-400 text-xs font-outfit font-bold flex items-center gap-1.5 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" /> Export JSON
          </button>
        </div>
      </div>

      {error && <AlertBanner severity="error" title="Report Generation Failed" message={error} />}

      {loading && !report ? (
        <div className="glass-card p-10 rounded-3xl text-center text-xs text-neutral-400 font-mono">
          Aggregating telemetry snapshots...
        </div>
      ) : report ? (
        <>
          <div className="glass-card p-5 rounded-3xl flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono text-neutral-400">
                Aggregated from <span className="text-white font-bold">{report.aggregates.sample_count}</span> telemetry snapshots
              </div>
              <div className="text-[11px] text-neutral-500 font-mono">
                Generated at: {new Date(report.generated_at).toLocaleString()}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {report.is_simulated && <StatusBadge label="Simulated Source Data" variant="warning" />}
              <StatusBadge label={`Total Incidents: ${report.incident_stats.total}`} variant="info" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="glass-card p-6 rounded-3xl space-y-2">
              <h2 className="text-xs font-mono uppercase tracking-wider text-neonCyan">Crowd &amp; Ingress Report</h2>
              <p className="text-xs text-neutral-200 leading-relaxed">{report.crowd_report}</p>
            </section>

            <section className="glass-card p-6 rounded-3xl space-y-2">
              <h2 className="text-xs font-mono uppercase tracking-wider text-neonGreen">Volunteer Operations</h2>
              <p className="text-xs text-neutral-200 leading-relaxed">{report.volunteer_report}</p>
            </section>

            <section className="glass-card p-6 rounded-3xl space-y-2">
              <h2 className="text-xs font-mono uppercase tracking-wider text-neonRed">Security &amp; Incident Ledger</h2>
              <p className="text-xs text-neutral-200 leading-relaxed">{report.security_report}</p>
            </section>

            <section className="glass-card p-6 rounded-3xl space-y-2">
              <h2 className="text-xs font-mono uppercase tracking-wider text-neonYellow">Sustainability &amp; Utilities</h2>
              <p className="text-xs text-neutral-200 leading-relaxed">{report.sustainability_report}</p>
            </section>

            <section className="glass-card p-6 rounded-3xl space-y-2 md:col-span-2">
              <h2 className="text-xs font-mono uppercase tracking-wider text-white">Executive Operational Summary</h2>
              <p className="text-xs text-neutral-200 leading-relaxed">{report.organizer_report}</p>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
