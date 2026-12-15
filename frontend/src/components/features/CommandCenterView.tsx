"use client";

import React from "react";
import Link from "next/link";
import { Activity, AlertTriangle, Bus, Leaf, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useTelemetry } from "@/context/TelemetryContext";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";

const VENUE_CAPACITY = 82500;

export function CommandCenterView() {
  const { telemetry, connectionStatus, telemetryError, refreshTelemetry } = useTelemetry();

  if (!telemetry) {
    return (
      <div className="space-y-4">
        {telemetryError && (
          <AlertBanner
            severity="error"
            title="Telemetry Stream Unavailable"
            message={telemetryError}
            action={
              <button
                type="button"
                onClick={refreshTelemetry}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white font-medium flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry
              </button>
            }
          />
        )}
        <div className="glass-card p-10 rounded-2xl text-center space-y-2">
          <p className="text-sm font-outfit font-bold text-white">Connecting to Authoritative Telemetry Stream...</p>
          <p className="text-xs text-slate-400 font-mono">Status: {connectionStatus}</p>
        </div>
      </div>
    );
  }

  const activeIncidents = telemetry.incidents || [];
  const gates = Object.entries(telemetry.crowd.gates || {});
  const availableVolunteers = telemetry.volunteers.filter((v) => v.status === "available").length;
  const occupancyPct = Math.min(100, Math.round((telemetry.total_scans / VENUE_CAPACITY) * 100));

  const gateChartData = gates.map(([name, data]) => ({
    gate: name.replace(" (", "\n(").split("\n")[0],
    load: data.load_percentage,
    wait: data.wait_time_mins,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-outfit font-bold text-white tracking-tight">
            Operations Command Center
          </h1>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            Synced {new Date(telemetry.updated_at).toLocaleTimeString()} &bull;{" "}
            {telemetry.is_simulated ? "DEMO (Simulated Telemetry)" : "Production Telemetry"}
          </p>
        </div>
        <button
          type="button"
          onClick={refreshTelemetry}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-white font-medium flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Sync Now
        </button>
      </div>

      {telemetryError && <AlertBanner severity="warning" title="Stream Notice" message={telemetryError} />}

      {activeIncidents.length > 0 ? (
        <AlertBanner
          severity="error"
          title={`${activeIncidents.length} Active Emergency Incident(s)`}
          message={`Latest: ${activeIncidents[0].category.toUpperCase()} at ${activeIncidents[0].location} (${activeIncidents[0].status.replace("_", " ")}).`}
          action={
            <Link
              href="/emergency"
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-outfit font-bold hover:bg-rose-500 inline-block"
            >
              View Incidents
            </Link>
          }
        />
      ) : (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-emerald-200">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>No active emergency incidents. All stadium sectors operating within nominal safety thresholds.</span>
          </div>
          <StatusBadge label="NOMINAL" variant="nominal" />
        </div>
      )}

      {/* Executive KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          title="Stadium Occupancy"
          value={`${occupancyPct}%`}
          subtitle={`${telemetry.total_scans.toLocaleString()} / ${VENUE_CAPACITY.toLocaleString()} scans`}
          badge={
            <StatusBadge
              label={telemetry.is_simulated ? "DEMO" : "LIVE"}
              variant={telemetry.is_simulated ? "warning" : "info"}
            />
          }
        >
          <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all duration-300"
              style={{ width: `${occupancyPct}%` }}
            />
          </div>
        </MetricCard>

        <MetricCard
          title="Stadium Health Index"
          value={`${telemetry.health_score}%`}
          subtitle={`Risk index: ${telemetry.risk_score} / 100`}
          badge={
            <StatusBadge
              label={telemetry.health_score >= 85 ? "STABLE" : telemetry.health_score >= 65 ? "ELEVATED" : "CRITICAL"}
              variant={telemetry.health_score >= 85 ? "nominal" : telemetry.health_score >= 65 ? "warning" : "critical"}
            />
          }
        >
          <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${telemetry.health_score}%` }}
            />
          </div>
        </MetricCard>

        <MetricCard
          title="Crowd & Gate Load"
          value={`${telemetry.crowd.average_load}%`}
          subtitle={`Concourse density: ${telemetry.crowd.concourse_density}`}
          badge={<Activity className="w-4 h-4 text-blue-400" aria-hidden="true" />}
        />

        <MetricCard
          title="Active Field Units"
          value={`${availableVolunteers}/${telemetry.volunteers.length}`}
          subtitle={`Medical: ${telemetry.medical_teams.length} | Security: ${telemetry.security_teams.length} | Open Incidents: ${activeIncidents.length}`}
          badge={
            activeIncidents.length > 0 ? (
              <AlertTriangle className="w-4 h-4 text-rose-400" aria-hidden="true" />
            ) : (
              <Users className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            )
          }
        />
      </div>

      {/* Gate Activity Chart + Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="glass-card p-6 rounded-2xl space-y-4 lg:col-span-2">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div>
              <h2 className="text-xs text-slate-400 uppercase tracking-widest font-mono">
                Gate Activity &amp; Wait-Time Distribution
              </h2>
              <p className="text-xs text-slate-500">Utilization (%) and queue wait (minutes) across ingress gates</p>
            </div>
            <StatusBadge label={`${gates.length} Active Gates`} variant="info" />
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gateChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="gate" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "rgba(148,163,184,0.25)",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "#f8fafc",
                  }}
                />
                <Bar dataKey="load" name="Gate Load (%)" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="wait" name="Wait (mins)" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {gates.map(([gateName, gData]) => (
              <div key={gateName} className="p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-white font-semibold">{gateName}</span>
                  <span className={gData.load_percentage > 85 ? "text-rose-400 font-bold tabular-nums" : "text-slate-300 tabular-nums"}>
                    {gData.load_percentage}%
                  </span>
                </div>
                <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      gData.load_percentage > 85 ? "bg-rose-500" : "bg-blue-500"
                    }`}
                    style={{ width: `${gData.load_percentage}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                  <span>Wait: {gData.wait_time_mins}m</span>
                  <span>Flow: {Math.round(gData.load_percentage * 1.5)}/min</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Concessions & Quick Overview */}
        <section className="glass-card p-6 rounded-2xl space-y-4">
          <h2 className="text-xs text-slate-400 uppercase tracking-widest font-mono">Concessions Queue Status</h2>
          <div className="space-y-3">
            {telemetry.concessions.map((con) => (
              <div
                key={con.id}
                className="p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl flex justify-between items-center gap-2"
              >
                <div>
                  <div className="text-xs font-semibold text-white">{con.name}</div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {con.sector || "Concourse"} &bull; Stock {con.stock_level}%
                  </div>
                </div>
                <StatusBadge
                  label={`${con.queue_time_mins}m wait`}
                  variant={con.queue_time_mins > 12 ? "warning" : "nominal"}
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Transport & Sustainability */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="glass-card p-6 rounded-2xl space-y-4">
          <h2 className="text-xs text-slate-400 uppercase tracking-widest font-mono flex items-center gap-2">
            <Bus className="w-4 h-4 text-blue-400" aria-hidden="true" /> Transit &amp; Parking
          </h2>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-slate-900/70 rounded-xl border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block">Parking Occupancy</span>
              <span className="text-xl font-outfit font-bold text-white mt-1 block tabular-nums">
                {telemetry.transport.parking.occupancy_percentage}%
              </span>
              <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                {telemetry.transport.parking.occupied_spaces.toLocaleString()} /{" "}
                {telemetry.transport.parking.total_spaces.toLocaleString()}
              </span>
            </div>
            <div className="p-4 bg-slate-900/70 rounded-xl border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block">Next Rail Arrivals</span>
              <span className="text-xl font-outfit font-bold text-white mt-1 block tabular-nums">
                {telemetry.transport.train_arrivals_mins.map((m) => `${m}m`).join(" / ")}
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                Delayed shuttles: {telemetry.transport.shuttles.filter((s) => s.status === "delayed").length}
              </span>
            </div>
          </div>
        </section>

        <section className="glass-card p-6 rounded-2xl space-y-4">
          <h2 className="text-xs text-slate-400 uppercase tracking-widest font-mono flex items-center gap-2">
            <Leaf className="w-4 h-4 text-emerald-400" aria-hidden="true" /> Sustainability Telemetry
          </h2>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-slate-900/70 rounded-xl border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block">Carbon Offset</span>
              <span className="text-xl font-outfit font-bold text-emerald-400 mt-1 block tabular-nums">
                {telemetry.sustainability.carbon_saved_kg} kg
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                Food saved: {telemetry.sustainability.food_waste_saved_kg} kg
              </span>
            </div>
            <div className="p-4 bg-slate-900/70 rounded-xl border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block">Energy Saved</span>
              <span className="text-xl font-outfit font-bold text-sky-400 mt-1 block tabular-nums">
                {telemetry.sustainability.energy_saved_kw} kW
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                Water: {telemetry.sustainability.water_saved_liters.toLocaleString()} L
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
