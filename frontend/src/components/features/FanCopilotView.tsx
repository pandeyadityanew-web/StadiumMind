"use client";

import React, { useState } from "react";
import {
  Accessibility,
  AlertTriangle,
  Camera,
  Clock,
  Globe,
  Navigation,
  Search,
  Users,
  Zap,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useTelemetry } from "@/context/TelemetryContext";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { CopilotResult } from "@/types/stadium";

export function FanCopilotView() {
  const { token, settings } = useAuth();
  const { addToast } = useTelemetry();

  const [query, setQuery] = useState("Where is Section 112?");
  const [language, setLanguage] = useState(settings.language || "en");
  const [wheelchair, setWheelchair] = useState(settings.wheelchair_routing || false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CopilotResult | null>(null);

  const executeQuery = async (overrideQuery?: string, isOcr = false) => {
    const q = (overrideQuery ?? query).trim();
    if (!q || !token) return;
    setLoading(true);
    setError(null);

    try {
      const data = await apiFetch<CopilotResult>("/api/v1/copilot", {
        method: "POST",
        token,
        body: JSON.stringify({
          query: q,
          language,
          image_data: isOcr ? "ocr_sign_gate3" : null,
          accessibility_profile: { requires_wheelchair: wheelchair },
        }),
      });
      setResult(data);
      addToast("Copilot Guidance Ready", "Response synthesized from backend agent orchestrator.", "info");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach Fan Copilot orchestrator.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="glass-card p-6 rounded-3xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-outfit font-bold text-white text-lg">StadiumMind Fan Copilot</h1>
            <p className="text-xs text-neutral-400">
              Connected to backend multi-agent orchestrator for routing, concessions, and accessibility
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setWheelchair((prev) => !prev)}
              aria-pressed={wheelchair}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
                wheelchair
                  ? "bg-neonCyan/20 text-neonCyan border-neonCyan"
                  : "border-white/10 text-neutral-300 hover:text-white"
              }`}
            >
              <Accessibility className="w-3.5 h-3.5" aria-hidden="true" /> Wheelchair Path
            </button>

            <label className="flex items-center gap-1.5 bg-neutral-900 border border-white/10 rounded-xl px-2.5 py-1.5">
              <Globe className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
              <span className="sr-only">Select Language</span>
              <select
                aria-label="Copilot Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as CopilotResult["language"] & typeof language)}
                className="bg-transparent text-white text-xs focus:outline-none cursor-pointer"
              >
                <option value="en" className="bg-neutral-950">English</option>
                <option value="es" className="bg-neutral-950">Espa&ntilde;ol</option>
                <option value="fr" className="bg-neutral-950">Fran&ccedil;ais</option>
                <option value="de" className="bg-neutral-950">Deutsch</option>
                <option value="pt" className="bg-neutral-950">Portugu&ecirc;s</option>
              </select>
            </label>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            executeQuery();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <button
            type="button"
            onClick={() => executeQuery("Where am I near Gate 3?", true)}
            disabled={loading}
            className="p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-neonCyan flex items-center justify-center gap-2 text-xs sm:w-auto"
            title="Simulate OCR Sign Scan"
            aria-label="Scan Location Sign"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span className="sm:hidden">Scan Sign (OCR)</span>
          </button>

          <input
            type="text"
            aria-label="Stadium navigation or operations query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask for seat routing, shortest concession queue, or accessibility path..."
            className="flex-1 bg-neutral-900 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white focus:outline-none focus:border-neonCyan"
          />

          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="px-6 py-3 bg-neonCyan hover:bg-cyan-400 text-obsidian font-extrabold rounded-2xl text-xs transition-colors font-outfit flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            {loading ? "Querying Agents..." : "Execute Search"}
          </button>
        </form>

        <div className="pt-3 border-t border-white/10 space-y-2">
          <div className="text-[11px] text-neutral-400 font-mono uppercase tracking-wider flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-neonCyan" aria-hidden="true" /> Quick Presets
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setQuery("Closest concession with shortest wait time?");
                executeQuery("Closest concession with shortest wait time?");
              }}
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs text-neutral-300"
            >
              Concession Wait Times
            </button>
            <button
              type="button"
              onClick={() => {
                setWheelchair(true);
                setQuery("Wheelchair step-free route to Section 112?");
                executeQuery("Wheelchair step-free route to Section 112?");
              }}
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs text-neutral-300"
            >
              Wheelchair Stepless Route
            </button>
            <button
              type="button"
              onClick={() => executeQuery("Where am I near Gate 3?", true)}
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs text-neutral-300"
            >
              OCR Sign Localization
            </button>
          </div>
        </div>
      </div>

      {error && <AlertBanner severity="error" title="Copilot Request Failed" message={error} />}

      {result ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="glass-card p-5 rounded-3xl space-y-2">
            <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-neonCyan" aria-hidden="true" /> Navigation Route
            </h2>
            <p className="text-xs text-white leading-relaxed">{result.navigation}</p>
          </div>

          <div className="glass-card p-5 rounded-3xl space-y-2">
            <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-neonCyan" aria-hidden="true" /> Estimated Duration
            </h2>
            <div className="text-2xl font-black font-outfit text-white">{result.eta}</div>
            <span className="text-[11px] text-neutral-400 font-mono">Adjusted for live gate load</span>
          </div>

          <div className="glass-card p-5 rounded-3xl space-y-2">
            <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-neonCyan" aria-hidden="true" /> Crowd Density
            </h2>
            <div className="text-xl font-bold font-outfit text-neonYellow">{result.crowd_level}</div>
            {result.is_simulated && <StatusBadge label="Simulated Telemetry" variant="warning" />}
          </div>

          <div className="glass-card p-5 rounded-3xl space-y-3 md:col-span-2">
            <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono">Suggested Path Nodes</h2>
            <div className="flex flex-wrap items-center gap-2">
              {result.suggested_route.map((step, idx) => (
                <React.Fragment key={`${step}-${idx}`}>
                  <span className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-xl text-xs font-mono text-white">
                    {step}
                  </span>
                  {idx < result.suggested_route.length - 1 && (
                    <span className="text-neutral-500 text-xs" aria-hidden="true">&rarr;</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="glass-card p-5 rounded-3xl space-y-2">
            <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono">Concessions</h2>
            <p className="text-xs text-neutral-300 leading-relaxed">{result.food}</p>
          </div>

          <div className="glass-card p-5 rounded-3xl space-y-2 md:col-span-2">
            <h2 className="text-xs text-neutral-400 uppercase tracking-widest font-mono">Accessibility</h2>
            <p className="text-xs text-neutral-300 leading-relaxed">{result.accessibility}</p>
          </div>

          <div className="glass-card p-5 rounded-3xl space-y-2">
            <h2 className="text-xs text-neonYellow uppercase tracking-widest font-mono flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" /> Warnings
            </h2>
            <ul className="text-xs text-neutral-300 space-y-1 list-disc list-inside">
              {result.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>

          <div className="glass-card p-4 rounded-3xl md:col-span-3 bg-white/[0.02]">
            <p className="text-[11px] text-neutral-400 font-mono">Sources: {result.sources}</p>
          </div>
        </div>
      ) : (
        <div className="glass-card p-12 rounded-3xl text-center flex flex-col items-center justify-center text-neutral-400 text-xs min-h-[240px] space-y-3">
          <Search className="w-8 h-8 text-neutral-600" aria-hidden="true" />
          <h2 className="font-outfit font-bold text-white text-sm">No search performed yet</h2>
          <p className="max-w-md mx-auto leading-relaxed">
            Search for a seat, gate, restroom, concession stand, or accessibility route to view guidance from the backend agent orchestrator.
          </p>
        </div>
      )}
    </div>
  );
}
