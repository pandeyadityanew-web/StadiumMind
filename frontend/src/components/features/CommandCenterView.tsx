"use client";

import React from "react";
import Link from "next/link";
import { Activity, AlertTriangle, Bus, Leaf, RefreshCw, Users } from "lucide-react";
import { useTelemetry } from "@/context/TelemetryContext";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";

export function CommandCenterView() {
  const { telemetry, connectionStatus, telemetryError, refreshTelemetry } = useTelemetry();

  if (!telemetry) {
    return (
      <div className="space-y-4">
        {telemetryError && (
          <AlertBanner
            severity="error"
            title="Telemetry Unavailable"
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
        <div className="glass-card p-10 rounded-3xl text-center space-y-2">
          <p className="text-sm font-outfit font-bold text-white">Connecting to Authoritative Telemetry Stream...</p>
          <p className="text-xs text-neutral-400 font-mono">Status: {connectionStatus}</p>
        </div>
      </div>
    );
  }

  const activeIncidents = telemetry.incidents || [];
  const gates = Object.entries(telemetry.crowd.gates || {});
  const availableVolunteers = telemetry.volunteers.filter((v) => v.status === "available").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-outfit font-bold text-white tracking-tight">
            Operations Command Center
          </h1>
          <p className="text-xs text-neutral-400 font-mono mt-0.5">
            Last telemetry sync: {new Date(telemetry.updated_at).toLocaleTimeString()} &bull; Source:{" "}
            {telemetry.is_simulated ? "Simulated Demo Stream" : "Production Telemetry"}
          </p>
        </div>
        <button
          type="button"
          onClick={refreshTelemetry}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white font-medium flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Sync Now
        </button>
      </div>

      {telemetryError && (
        <AlertBanner severity="warning" title="Stream Notice" message={telemetryError} />
      )}

      {activeIncidents.length > 0 && (
        <AlertBanner
          severity="error"
          title={`${activeIncidents.length} Active Emergency Incident(s)`}
          message={`Latest: ${activeIncidents[0].category.toUpperCase()} at ${activeIncidents[0].location} (${activeIncidents[0].status.replace("_", " ")}).`}
          action={
            <Link
              href="/emergency"
              className="px-4 py-2 rounded-xl bg-neonRed text-white text-xs font-outfit font-bold hover:bg-red-500 inline-block"
            >
              Manage Incidents
            </Link>
          }
        />
      )}

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Stadium Health Index"
          value={`${telemetry.health_score}%`}
          subtitle="Composite operational safety"
          badge={
            <StatusBadge
              label={telemetry.health_score >= 85 ? "STABLE" : telemetry.health_score >= 65 ? "ELEVATED" : "CRITICAL"}
              variant={telemetry.health_score >= 85 ? "nominal" : telemetry.health_score >= 65 ? "warning" : "critical"}
            />
          }
        >
          <div className="w-full bg-neutral-900 h-2 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-neonCyan to-neonGreen transition-all duration-300"
              style={{ width: `${telemetry.health_score}%` }}
            />
          </div>
        </MetricCard>

        <MetricCard
          title="Operational Risk Score"
          value={telemetry.risk_score}
          subtitle={`Concourse density: ${telemetry.crowd.concourse_density}`}
          badge={
            <StatusBadge
              label={telemetry.risk_score < 25 ? "LOW" : telemetry.risk_score < 50 ? "MODERATE" : "HIGH"}
              variant={telemetry.risk_score < 25 ? "nominal" : telemetry.risk_score < 50 ? "warning" : "critical"}
            />
          }
        />

        <MetricCard
          title="Mean Gate Load"
          value={`${telemetry.crowd.average_load}%`}
          subtitle={`Total ingress scans: ${telemetry.total_scans.toLocaleString()}`}
          badge={<Activity className="w-4 h-4 text-neonCyan" aria-hidden="true" />}
        />

        <MetricCard
          title="Active Field Staff"
          value={`${availableVolunteers}/${telemetry.volunteers.length}`}
          subtitle={`Medical: ${telemetry.medical_teams.length} | Security: ${telemetry.security_teams.length}`}
          badge={<Users className="w-4 h-4 text-neonGreen" aria-hidden="true" />}
        />
      </div>

      {/* Gate Ingress & Concessions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="glass-card p-6 rounded-3xl space-y-4 lg:col-span-2">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono">
                Gate Ingress Load &amp; Wait Times
              </h2>
              <p className="text-xs text-neutral-500">Authoritative checkpoint telemetry</p>
            </div>
            <StatusBadge label={`${gates.length} Gates`} variant="info" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {gates.map(([gateName, gData]) => (
              <div key={gateName} className="p-4 bg-white/5 border border-white/10 rounded-2xl space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-white font-bold font-outfit">{gateName}</span>
                  <span className={gData.load_percentage > 85 ? "text-neonRed font-bold" : "text-neutral-300"}>
                    {gData.load_percentage}% load
                  </span>
                </div>
                <div className="w-full bg-neutral-950 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      gData.load_percentage > 85 ? "bg-neonRed" : "bg-neonCyan"
                    }`}
                    style={{ width: `${gData.load_percentage}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-neutral-400 font-mono">
                  <span>Wait: {gData.wait_time_mins}m</span>
                  <span>Throughput: {Math.round(gData.load_percentage * 1.5)}/m</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-card p-6 rounded-3xl space-y-4">
          <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono">Concessions Queues</h2>
          <div className="space-y-3">
            {telemetry.concessions.map((con) => (
              <div key={con.id} className="p-3 bg-white/5 border border-white/10 rounded-2xl flex justify-between items-center">
                <div>
                  <div className="text-xs font-bold text-white">{con.name}</div>
                  <div className="text-[11px] text-neutral-400 font-mono">Stock: {con.stock_level}%</div>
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
        <section className="glass-card p-6 rounded-3xl space-y-4">
          <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono flex items-center gap-2">
            <Bus className="w-4 h-4 text-neonCyan" aria-hidden="true" /> Transit &amp; Parking
          </h2>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 bg-white/5 rounded-2xl border border-white/10">
              <span className="text-neutral-400 font-mono text-[10px] uppercase block">Parking Occupancy</span>
              <span className="text-xl font-outfit font-bold text-white mt-1 block">
                {telemetry.transport.parking.occupancy_percentage}%
              </span>
              <span className="text-[11px] text-neutral-400 font-mono">
                {telemetry.transport.parking.occupied_spaces.toLocaleString()} /{" "}
                {telemetry.transport.parking.total_spaces.toLocaleString()} spaces
              </span>
            </div>
            <div className="p-3.5 bg-white/5 rounded-2xl border border-white/10">
              <span className="text-neutral-400 font-mono text-[10px] uppercase block">Next Rail Arrivals</span>
              <span className="text-xl font-outfit font-bold text-white mt-1 block">
                {telemetry.transport.train_arrivals_mins.map((m) => `${m}m`).join(" / ")}
              </span>
              <span className="text-[11px] text-neutral-400 font-mono">
                Delayed shuttles: {telemetry.transport.shuttles.filter((s) => s.status === "delayed").length}
              </span>
            </div>
          </div>
        </section>

        <section className="glass-card p-6 rounded-3xl space-y-4">
          <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono flex items-center gap-2">
            <Leaf className="w-4 h-4 text-neonGreen" aria-hidden="true" /> Sustainability Telemetry
          </h2>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 bg-white/5 rounded-2xl border border-white/10">
              <span className="text-neutral-400 font-mono text-[10px] uppercase block">Carbon Offset</span>
              <span className="text-xl font-outfit font-bold text-neonGreen mt-1 block">
                {telemetry.sustainability.carbon_saved_kg} kg
              </span>
              <span className="text-[11px] text-neutral-400 font-mono">
                Food saved: {telemetry.sustainability.food_waste_saved_kg} kg
              </span>
            </div>
            <div className="p-3.5 bg-white/5 rounded-2xl border border-white/10">
              <span className="text-neutral-400 font-mono text-[10px] uppercase block">Energy Saved</span>
              <span className="text-xl font-outfit font-bold text-neonCyan mt-1 block">
                {telemetry.sustainability.energy_saved_kw} kW
              </span>
              <span className="text-[11px] text-neutral-400 font-mono">
                Water: {telemetry.sustainability.water_saved_liters.toLocaleString()} L
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
