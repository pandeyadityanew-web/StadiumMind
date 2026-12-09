"use client";

import React, { useState } from "react";
import { Play, Info } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SimulationResult } from "@/types/stadium";

export function SimulatorView() {
  const { token, user } = useAuth();
  const canSimulate = user?.role === "admin" || user?.role === "operator";

  const [scenarioType, setScenarioType] = useState<"gate_closure" | "crowd_surge" | "weather_event" | "custom">("gate_closure");
  const [targetSector, setTargetSector] = useState("Gate B");
  const [crowdSurgePct, setCrowdSurgePct] = useState(15);
  const [gateClosureCount, setGateClosureCount] = useState(1);
  const [weatherSeverity, setWeatherSeverity] = useState<"clear" | "rain" | "severe_storm">("clear");
  const [customNotes, setCustomNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SimulationResult | null>(null);

  const runSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !canSimulate) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<SimulationResult>("/api/v1/simulator", {
        method: "POST",
        token,
        body: JSON.stringify({
          scenario_type: scenarioType,
          target_sector: targetSector,
          crowd_surge_pct: crowdSurgePct,
          gate_closure_count: gateClosureCount,
          weather_severity: weatherSeverity,
          custom_notes: customNotes,
        }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run simulation model.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-outfit font-bold text-white">Explainable Scenario Simulator</h1>
        <p className="text-xs text-neutral-400">
          Deterministic queueing and capacity impact model comparing current observations with projected outcomes
        </p>
      </div>

      {!canSimulate && (
        <AlertBanner
          severity="info"
          title="Operator Role Required"
          message="Only 'operator' or 'admin' roles may execute capacity simulations."
        />
      )}

      <form onSubmit={runSimulation} className="glass-card p-6 rounded-3xl space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="text-[11px] font-mono text-neutral-400 uppercase block">Scenario Type</span>
            <select
              value={scenarioType}
              onChange={(e) => setScenarioType(e.target.value as typeof scenarioType)}
              className="w-full bg-neutral-900 border border-white/10 rounded-xl px-3 py-2.5 text-white"
            >
              <option value="gate_closure">Gate Closure / Outage</option>
              <option value="crowd_surge">Rapid Ingress Surge</option>
              <option value="weather_event">Weather Disruption</option>
              <option value="custom">Combined Stress Test</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-[11px] font-mono text-neutral-400 uppercase block">Target Gate / Sector</span>
            <select
              value={targetSector}
              onChange={(e) => setTargetSector(e.target.value)}
              className="w-full bg-neutral-900 border border-white/10 rounded-xl px-3 py-2.5 text-white"
            >
              <option value="Gate A">Gate A (North)</option>
              <option value="Gate B">Gate B (East)</option>
              <option value="Gate C">Gate C (South)</option>
              <option value="Gate D">Gate D (West)</option>
              <option value="all">All Sectors</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-[11px] font-mono text-neutral-400 uppercase block">Weather Condition</span>
            <select
              value={weatherSeverity}
              onChange={(e) => setWeatherSeverity(e.target.value as typeof weatherSeverity)}
              className="w-full bg-neutral-900 border border-white/10 rounded-xl px-3 py-2.5 text-white"
            >
              <option value="clear">Clear</option>
              <option value="rain">Moderate Rain</option>
              <option value="severe_storm">Severe Storm</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-[11px] font-mono text-neutral-400 uppercase block">
              Ingress Surge (+{crowdSurgePct}%)
            </span>
            <input
              type="range"
              min={0}
              max={80}
              step={5}
              value={crowdSurgePct}
              onChange={(e) => setCrowdSurgePct(Number(e.target.value))}
              className="w-full accent-neonCyan"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-[11px] font-mono text-neutral-400 uppercase block">
              Closed Gates ({gateClosureCount})
            </span>
            <input
              type="range"
              min={0}
              max={3}
              step={1}
              value={gateClosureCount}
              onChange={(e) => setGateClosureCount(Number(e.target.value))}
              className="w-full accent-neonCyan"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-[11px] font-mono text-neutral-400 uppercase block">Operator Notes (Optional)</span>
            <input
              type="text"
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="e.g., Power transfer test at Gate B"
              className="w-full bg-neutral-900 border border-white/10 rounded-xl px-3 py-2 text-white"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!canSimulate || loading}
            className="px-6 py-2.5 bg-neonCyan hover:bg-cyan-400 text-obsidian font-extrabold rounded-xl text-xs font-outfit flex items-center gap-2 disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            {loading ? "Computing Model..." : "Run Simulation"}
          </button>
        </div>
      </form>

      {error && <AlertBanner severity="error" title="Simulation Error" message={error} />}

      {result && (
        <div className="space-y-6">
          <div className="glass-card p-6 rounded-3xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm font-outfit font-bold text-white">{result.scenario_summary}</h2>
              <StatusBadge
                label={`Projected Risk: ${result.projections.risk_level}`}
                variant={
                  result.projections.risk_level === "CRITICAL" || result.projections.risk_level === "HIGH"
                    ? "critical"
                    : "warning"
                }
              />
            </div>

            {/* Explicitly distinguish Observed vs Projected */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                <span className="text-[10px] font-mono uppercase text-neutral-400 block">
                  Current Observations ({result.observations.telemetry_is_simulated ? "Simulated Stream" : "Live"})
                </span>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-neutral-500 block">Health</span>
                    <span className="font-bold text-white">{result.observations.observed_health_score}%</span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block">Risk</span>
                    <span className="font-bold text-white">{result.observations.observed_risk_score}</span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block">Avg Load</span>
                    <span className="font-bold text-white">{result.observations.observed_avg_gate_load_pct}%</span>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-neonCyan/5 border border-neonCyan/20 space-y-2">
                <span className="text-[10px] font-mono uppercase text-neonCyan block">Modeled Projections</span>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-neutral-400 block">Health</span>
                    <span className="font-bold text-white">
                      {result.projections.projected_health_score}% ({result.projections.stadium_health_impact_delta}%)
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block">Risk</span>
                    <span className="font-bold text-neonRed">{result.projections.projected_risk_score}</span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block">Avg Load</span>
                    <span className="font-bold text-neonYellow">{result.projections.projected_avg_gate_load_pct}%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Per-gate comparison table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] font-mono uppercase text-neutral-400">
                    <th className="py-2 pr-4">Gate</th>
                    <th className="py-2 pr-4">Observed Load</th>
                    <th className="py-2 pr-4">Projected Load</th>
                    <th className="py-2 pr-4">Projected Wait</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(result.projections.gate_breakdown).map(([gate, g]) => (
                    <tr key={gate} className="border-b border-white/5">
                      <td className="py-2.5 pr-4 font-bold text-white">{gate}</td>
                      <td className="py-2.5 pr-4 font-mono text-neutral-300">{g.observed_load_pct}%</td>
                      <td className="py-2.5 pr-4 font-mono text-white">{g.projected_load_pct}%</td>
                      <td className="py-2.5 pr-4 font-mono text-neutral-300">{g.projected_wait_mins}m</td>
                      <td className="py-2.5">
                        <StatusBadge
                          label={g.projected_status}
                          variant={
                            g.projected_status === "CRITICAL"
                              ? "critical"
                              : g.projected_status === "ELEVATED"
                                ? "warning"
                                : "nominal"
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="space-y-1.5">
                <h3 className="text-xs font-mono uppercase text-neutral-400">Modeled Consequences</h3>
                <ul className="text-xs text-neutral-200 list-disc list-inside space-y-1">
                  {result.consequences.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xs font-mono uppercase text-neonGreen">Recommended Mitigations</h3>
                <ul className="text-xs text-neutral-200 list-disc list-inside space-y-1">
                  {result.recommended_mitigations.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-1.5">
              <h3 className="text-[11px] font-mono uppercase text-neutral-400 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-neonCyan" aria-hidden="true" /> Model Assumptions &amp; Transparency
              </h3>
              <ul className="text-[11px] text-neutral-400 list-disc list-inside space-y-0.5">
                {result.model_assumptions.map((a, idx) => (
                  <li key={idx}>{a}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
