"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Flame, Megaphone, ShieldAlert, UserCheck, Users, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useTelemetry } from "@/context/TelemetryContext";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { IncidentData } from "@/types/stadium";

export function EmergencyView() {
  const { token, user } = useAuth();
  const { addToast, refreshTelemetry } = useTelemetry();

  const [incidents, setIncidents] = useState<IncidentData[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationInput, setLocationInput] = useState("Section 112 Ingress Corridor B");
  const [confirmAction, setConfirmAction] = useState<{
    type: "approve" | "reject" | "resolve";
    incident: IncidentData;
  } | null>(null);

  const canOperate = user?.role === "admin" || user?.role === "operator";

  const loadIncidents = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ incidents: IncidentData[] }>("/api/v1/emergency/incidents?include_resolved=true", {
        token,
      });
      setIncidents(data.incidents);
      if (data.incidents.length > 0 && !selectedId) {
        setSelectedId(data.incidents[0].id);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load persistent incidents.");
    } finally {
      setLoading(false);
    }
  }, [token, selectedId]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const triggerIncident = async (
    category: "medical" | "security" | "fire" | "lost_child",
    description: string,
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
  ) => {
    if (!token || !canOperate) return;
    setActionLoading(true);
    setError(null);
    try {
      const created = await apiFetch<IncidentData>("/api/v1/emergency/trigger", {
        method: "POST",
        token,
        body: JSON.stringify({
          category,
          description,
          location_label: locationInput.trim() || "Section 112",
          severity,
        }),
      });
      setIncidents((prev) => [created, ...prev]);
      setSelectedId(created.id);
      await refreshTelemetry();
      addToast(
        `Incident Logged: ${created.id}`,
        "Awaiting authenticated human approval before responder dispatch.",
        "warning"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log emergency incident.");
    } finally {
      setActionLoading(false);
    }
  };

  const executeLifecycleTransition = async () => {
    if (!token || !confirmAction) return;
    setActionLoading(true);
    setError(null);
    const { type, incident } = confirmAction;

    const endpoint =
      type === "approve"
        ? `/api/v1/emergency/${incident.id}/approve`
        : type === "reject"
          ? `/api/v1/emergency/${incident.id}/reject`
          : `/api/v1/emergency/resolve/${incident.id}`;

    try {
      const updated = await apiFetch<IncidentData>(endpoint, { method: "POST", token });
      setIncidents((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setConfirmAction(null);
      await refreshTelemetry();
      addToast(
        `Incident ${updated.id} Updated`,
        `Status transitioned to ${updated.status.replace("_", " ").toUpperCase()}.`,
        type === "approve" ? "danger" : "success"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update incident lifecycle.");
    } finally {
      setActionLoading(false);
    }
  };

  const selectedIncident = incidents.find((i) => i.id === selectedId) || incidents[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-outfit font-bold text-white">Emergency &amp; Dispatch Lifecycle</h1>
          <p className="text-xs text-neutral-400">
            Persistent incident ledger with mandatory human-in-the-loop dispatch authorization
          </p>
        </div>
        <StatusBadge label={`${incidents.filter((i) => i.status !== "resolved" && i.status !== "rejected").length} Open`} variant="critical" />
      </div>

      {!canOperate && (
        <AlertBanner
          severity="info"
          title="Read-Only Viewer Mode"
          message="Your current role ('viewer') can inspect incidents but cannot trigger, approve, or resolve dispatches."
        />
      )}

      {error && <AlertBanner severity="error" title="Emergency Operation Error" message={error} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Trigger Panel + Incident Queue */}
        <div className="space-y-6">
          <section className="glass-card p-5 rounded-3xl space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-widest text-neutral-300">Log New Incident</h2>
            <div className="space-y-1.5">
              <label htmlFor="incident-location" className="text-[11px] text-neutral-400 font-mono block">
                Target Location
              </label>
              <input
                id="incident-location"
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                disabled={!canOperate}
                className="w-full bg-neutral-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-neonCyan disabled:opacity-50"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              <button
                type="button"
                disabled={!canOperate || actionLoading}
                onClick={() => triggerIncident("medical", "Medical distress reported in concourse", "CRITICAL")}
                className="w-full p-3.5 bg-neonRed/10 hover:bg-neonRed/20 border border-neonRed/30 text-neonRed rounded-2xl text-left transition-colors disabled:opacity-40"
              >
                <span className="font-outfit font-bold text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" /> Medical Emergency (CRITICAL)
                </span>
              </button>

              <button
                type="button"
                disabled={!canOperate || actionLoading}
                onClick={() => triggerIncident("fire", "Thermal/smoke sensor anomaly detected", "HIGH")}
                className="w-full p-3.5 bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 text-orange-400 rounded-2xl text-left transition-colors disabled:opacity-40"
              >
                <span className="font-outfit font-bold text-xs flex items-center gap-2">
                  <Flame className="w-4 h-4" aria-hidden="true" /> Fire / Smoke Alert (HIGH)
                </span>
              </button>

              <button
                type="button"
                disabled={!canOperate || actionLoading}
                onClick={() => triggerIncident("security", "Perimeter / unattended item alert", "HIGH")}
                className="w-full p-3.5 bg-neonYellow/10 hover:bg-neonYellow/20 border border-neonYellow/30 text-neonYellow rounded-2xl text-left transition-colors disabled:opacity-40"
              >
                <span className="font-outfit font-bold text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4" aria-hidden="true" /> Security Threat (HIGH)
                </span>
              </button>

              <button
                type="button"
                disabled={!canOperate || actionLoading}
                onClick={() => triggerIncident("lost_child", "Missing minor reported at checkpoint", "MEDIUM")}
                className="w-full p-3.5 bg-neonCyan/10 hover:bg-neonCyan/20 border border-neonCyan/30 text-neonCyan rounded-2xl text-left transition-colors disabled:opacity-40"
              >
                <span className="font-outfit font-bold text-xs flex items-center gap-2">
                  <Users className="w-4 h-4" aria-hidden="true" /> Lost Child Protocol (MEDIUM)
                </span>
              </button>
            </div>
          </section>

          <section className="glass-card p-5 rounded-3xl space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-widest text-neutral-300">Persistent Incident Queue</h2>
            {loading ? (
              <p className="text-xs text-neutral-400 font-mono">Loading incidents...</p>
            ) : incidents.length === 0 ? (
              <p className="text-xs text-neutral-500 font-mono py-4 text-center">No incidents recorded.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {incidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => setSelectedId(inc.id)}
                    className={`w-full text-left p-3 rounded-2xl border transition-colors ${
                      selectedIncident?.id === inc.id
                        ? "bg-white/10 border-neonCyan/40"
                        : "bg-white/[0.03] border-white/10 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-xs font-bold text-white font-mono">{inc.id}</span>
                      <StatusBadge
                        label={inc.status.replace("_", " ")}
                        variant={
                          inc.status === "resolved"
                            ? "nominal"
                            : inc.status === "pending_approval"
                              ? "warning"
                              : inc.status === "rejected"
                                ? "neutral"
                                : "critical"
                        }
                      />
                    </div>
                    <p className="text-[11px] text-neutral-300 mt-1 truncate">
                      {inc.category.toUpperCase()} &bull; {inc.location}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Selected Incident Detail & Approval Controls */}
        <div className="lg:col-span-2">
          {selectedIncident ? (
            <div className="space-y-4">
              <div className="glass-card p-6 rounded-3xl border-l-4 border-neonRed space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono font-bold text-neonRed">{selectedIncident.id}</span>
                      <StatusBadge label={selectedIncident.severity} variant="critical" />
                      <StatusBadge
                        label={selectedIncident.status.replace("_", " ")}
                        variant={selectedIncident.status === "resolved" ? "nominal" : "warning"}
                      />
                    </div>
                    <h2 className="text-lg font-outfit font-bold text-white mt-1 capitalize">
                      {selectedIncident.category.replace("_", " ")} Incident &mdash; {selectedIncident.location}
                    </h2>
                  </div>

                  {canOperate && (
                    <div className="flex flex-wrap gap-2">
                      {selectedIncident.status === "pending_approval" && (
                        <>
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: "approve", incident: selectedIncident })}
                            className="px-4 py-2 rounded-xl bg-neonRed hover:bg-red-500 text-white text-xs font-outfit font-bold flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Approve Dispatch
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: "reject", incident: selectedIncident })}
                            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-300 text-xs font-medium flex items-center gap-1.5"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" /> Dismiss
                          </button>
                        </>
                      )}
                      {selectedIncident.status === "approved_dispatched" && (
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: "resolve", incident: selectedIncident })}
                          className="px-4 py-2 rounded-xl bg-neonGreen text-obsidian hover:bg-emerald-400 text-xs font-outfit font-bold flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Mark Resolved
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-xs text-neutral-200 leading-relaxed">{selectedIncident.description}</p>
                <div className="text-[11px] text-neutral-400 font-mono">
                  Created by: {selectedIncident.created_by}
                  {selectedIncident.approved_by ? ` | Approved by: ${selectedIncident.approved_by}` : ""}
                  {selectedIncident.resolved_by ? ` | Resolved by: ${selectedIncident.resolved_by}` : ""}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="glass-card p-5 rounded-3xl space-y-2">
                  <h3 className="text-xs text-neutral-400 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-neonRed" aria-hidden="true" /> Target Responder ETA
                  </h3>
                  <div className="text-2xl font-black font-outfit text-white">
                    {Math.floor(selectedIncident.eta_seconds / 60)}m {selectedIncident.eta_seconds % 60}s
                  </div>
                  <p className="text-[11px] text-neutral-400 font-mono">Route: {selectedIncident.dispatch_route.join(" -> ")}</p>
                </div>

                <div className="glass-card p-5 rounded-3xl space-y-2">
                  <h3 className="text-xs text-neutral-400 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-neonGreen" aria-hidden="true" /> Assigned Responders
                  </h3>
                  <ul className="space-y-1.5">
                    {selectedIncident.recommended_responders.map((resp, idx) => (
                      <li key={idx} className="text-xs text-white font-mono bg-white/5 px-3 py-1.5 rounded-xl">
                        {resp}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="glass-card p-5 rounded-3xl space-y-2">
                  <h3 className="text-xs text-neutral-400 uppercase tracking-wider font-mono">Audit Timeline</h3>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {selectedIncident.timeline.map((line, idx) => (
                      <div key={idx} className="text-[11px] text-neutral-300 font-mono border-l-2 border-white/15 pl-2.5">
                        {line}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="glass-card p-5 rounded-3xl space-y-2">
                  <h3 className="text-xs text-neutral-400 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <Megaphone className="w-3.5 h-3.5 text-neonCyan" aria-hidden="true" /> Draft Public Announcement
                  </h3>
                  <p className="text-xs text-neutral-200 italic leading-relaxed">
                    &ldquo;{selectedIncident.announcement_draft}&rdquo;
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-card p-12 rounded-3xl text-center text-neutral-400 text-xs min-h-[300px] flex flex-col items-center justify-center space-y-2">
              <AlertTriangle className="w-7 h-7 text-neutral-600" aria-hidden="true" />
              <p>Select or log an incident to manage its verified dispatch lifecycle.</p>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === "approve"
            ? `Authorize Dispatch for ${confirmAction.incident.id}?`
            : confirmAction?.type === "reject"
              ? `Dismiss Incident ${confirmAction?.incident.id}?`
              : `Mark ${confirmAction?.incident.id} Resolved?`
        }
        description={
          confirmAction?.type === "approve"
            ? `This will record your human authorization (${user?.username}) in the audit ledger and dispatch ${confirmAction.incident.recommended_responders.join(", ")}.`
            : confirmAction?.type === "reject"
              ? "This will close the incident as dismissed/false alarm and log your decision."
              : "Confirm that field responders have cleared the incident and normal operations can resume."
        }
        confirmLabel={
          confirmAction?.type === "approve"
            ? "Authorize & Dispatch"
            : confirmAction?.type === "reject"
              ? "Dismiss Incident"
              : "Confirm Resolution"
        }
        variant={confirmAction?.type === "approve" ? "danger" : "primary"}
        loading={actionLoading}
        onConfirm={executeLifecycleTransition}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
