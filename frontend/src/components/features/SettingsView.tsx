"use client";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useTelemetry } from "@/context/TelemetryContext";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { AuditLogEntry, UserSettings } from "@/types/stadium";

export function SettingsView() {
  const { user, token, settings, updateSettings } = useAuth();
  const { addToast } = useTelemetry();

  const [draft, setDraft] = useState<UserSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (!token || (user?.role !== "admin" && user?.role !== "operator")) return;
    apiFetch<{ logs: AuditLogEntry[] }>("/api/v1/audit-logs?limit=25", { token })
      .then((res) => setAuditLogs(res.logs))
      .catch(() => {
        // Non-critical if user lacks permissions
      });
  }, [token, user?.role]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await updateSettings(draft);
      addToast("Settings Saved", "Your accessibility and platform preferences were persisted to the backend.", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const isViewer = user?.role === "viewer";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-outfit font-bold text-white">Settings &amp; Audit Ledger</h1>
          <p className="text-xs text-slate-400">Persisted per-operator preferences and system audit trail</p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || isViewer}
          className="self-start sm:self-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs font-outfit flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          {saving ? "Saving..." : isViewer ? "Read-Only (Viewer)" : "Save Settings"}
        </button>
      </div>

      {isViewer && (
        <AlertBanner
          severity="info"
          title="Viewer Read-Only Mode"
          message="Demo Viewer accounts can inspect platform configuration and accessibility settings, while persistent backend writes and audit logs are restricted to Operator and Admin roles."
        />
      )}

      {error && <AlertBanner severity="error" title="Save Failed" message={error} />}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="glass-card p-5 rounded-3xl space-y-4">
          <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono">Accessibility &amp; Display</h2>

          <div className="flex justify-between items-center">
            <div>
              <div className="text-xs font-bold text-white">High Contrast UI</div>
              <div className="text-[11px] text-neutral-400">Increase contrast ratio</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.high_contrast}
              aria-label="Toggle High Contrast UI"
              onClick={() => setDraft((p) => ({ ...p, high_contrast: !p.high_contrast }))}
              className={`w-10 h-5 rounded-full p-0.5 transition-colors flex ${
                draft.high_contrast ? "bg-neonCyan justify-end" : "bg-neutral-800 justify-start"
              }`}
            >
              <span className="w-4 h-4 bg-white rounded-full" />
            </button>
          </div>

          <div className="flex justify-between items-center">
            <div>
              <div className="text-xs font-bold text-white">Reduced Motion</div>
              <div className="text-[11px] text-neutral-400">Disable decorative animations</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.reduced_motion}
              aria-label="Toggle Reduced Motion"
              onClick={() => setDraft((p) => ({ ...p, reduced_motion: !p.reduced_motion }))}
              className={`w-10 h-5 rounded-full p-0.5 transition-colors flex ${
                draft.reduced_motion ? "bg-neonCyan justify-end" : "bg-neutral-800 justify-start"
              }`}
            >
              <span className="w-4 h-4 bg-white rounded-full" />
            </button>
          </div>

          <div className="flex justify-between items-center">
            <div>
              <div className="text-xs font-bold text-white">Base Font Size</div>
              <div className="text-[11px] text-neutral-400">12px to 22px</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease font size"
                onClick={() => setDraft((p) => ({ ...p, font_size: Math.max(12, p.font_size - 1) }))}
                className="px-2.5 py-1 bg-white/5 border border-white/10 rounded-lg text-xs font-mono"
              >
                -
              </button>
              <span className="text-xs font-mono text-white w-10 text-center">{draft.font_size}px</span>
              <button
                type="button"
                aria-label="Increase font size"
                onClick={() => setDraft((p) => ({ ...p, font_size: Math.min(22, p.font_size + 1) }))}
                className="px-2.5 py-1 bg-white/5 border border-white/10 rounded-lg text-xs font-mono"
              >
                +
              </button>
            </div>
          </div>
        </section>

        <section className="glass-card p-5 rounded-3xl space-y-4">
          <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono">Routing, Audio &amp; Model</h2>

          <div className="flex justify-between items-center">
            <div>
              <div className="text-xs font-bold text-white">Audio Narration Alerts</div>
              <div className="text-[11px] text-neutral-400">Speak toast alerts via SpeechSynthesis</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.screen_reader}
              aria-label="Toggle Audio Narration Alerts"
              onClick={() => setDraft((p) => ({ ...p, screen_reader: !p.screen_reader }))}
              className={`w-10 h-5 rounded-full p-0.5 transition-colors flex ${
                draft.screen_reader ? "bg-neonCyan justify-end" : "bg-neutral-800 justify-start"
              }`}
            >
              <span className="w-4 h-4 bg-white rounded-full" />
            </button>
          </div>

          <div className="flex justify-between items-center">
            <div>
              <div className="text-xs font-bold text-white">Default Step-Free Routing</div>
              <div className="text-[11px] text-neutral-400">Prefer elevators &amp; ramps in Copilot</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.wheelchair_routing}
              aria-label="Toggle Default Step-Free Routing"
              onClick={() => setDraft((p) => ({ ...p, wheelchair_routing: !p.wheelchair_routing }))}
              className={`w-10 h-5 rounded-full p-0.5 transition-colors flex ${
                draft.wheelchair_routing ? "bg-neonCyan justify-end" : "bg-neutral-800 justify-start"
              }`}
            >
              <span className="w-4 h-4 bg-white rounded-full" />
            </button>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="text-[11px] font-mono text-neutral-400 uppercase">Default Language</span>
            <select
              value={draft.language}
              onChange={(e) => setDraft((p) => ({ ...p, language: e.target.value as UserSettings["language"] }))}
              className="w-full bg-neutral-900 border border-white/10 rounded-xl px-3 py-2 text-white"
            >
              <option value="en">English (US)</option>
              <option value="es">Espa&ntilde;ol</option>
              <option value="fr">Fran&ccedil;ais</option>
              <option value="de">Deutsch</option>
              <option value="pt">Portugu&ecirc;s</option>
            </select>
          </label>
        </section>
      </div>

      {auditLogs.length > 0 && (
        <section className="glass-card p-6 rounded-3xl space-y-4">
          <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono">
            Recent Security &amp; Operations Audit Trail
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[10px] font-mono uppercase text-neutral-400">
                  <th className="py-2 pr-4">Timestamp</th>
                  <th className="py-2 pr-4">Actor</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Action</th>
                  <th className="py-2">Resource</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id} className="border-b border-white/5 font-mono text-[11px]">
                    <td className="py-2 pr-4 text-neutral-400">{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="py-2 pr-4 text-white">{log.actor}</td>
                    <td className="py-2 pr-4 text-neonCyan">{log.role}</td>
                    <td className="py-2 pr-4 text-neutral-200">{log.action}</td>
                    <td className="py-2 text-neutral-400">
                      {log.resource_type}
                      {log.resource_id ? `:${log.resource_id}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
