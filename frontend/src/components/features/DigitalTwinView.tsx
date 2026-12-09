"use client";

import React, { useState } from "react";
import { useTelemetry } from "@/context/TelemetryContext";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface SelectedEntity {
  id: string;
  name: string;
  type: string;
  status: string;
  extra?: string;
}

const CENTER_LAT = 40.8135;
const CENTER_LNG = -74.0743;

function toSvgCoords(lat: number, lng: number): { x: number; y: number } {
  const x = Math.max(40, Math.min(760, 400 + (lng - CENTER_LNG) * 55000));
  const y = Math.max(40, Math.min(460, 250 - (lat - CENTER_LAT) * 55000));
  return { x, y };
}

export function DigitalTwinView() {
  const { telemetry } = useTelemetry();
  const [filters, setFilters] = useState({
    volunteers: true,
    medical: true,
    security: true,
    concessions: true,
    facilities: true,
    incidents: true,
  });
  const [selected, setSelected] = useState<SelectedEntity | null>(null);

  if (!telemetry) {
    return (
      <AlertBanner
        severity="info"
        title="Digital Twin Waiting for Telemetry"
        message="Connect to the backend telemetry stream to render live entity coordinates."
      />
    );
  }

  const gateEntries = Object.entries(telemetry.crowd.gates || {});
  const gatePositions: Record<string, { x: number; y: number }> = {
    "Gate A (North)": { x: 400, y: 75 },
    "Gate B (East)": { x: 690, y: 250 },
    "Gate C (South)": { x: 400, y: 425 },
    "Gate D (West)": { x: 110, y: 250 },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-outfit font-bold text-white">Interactive Stadium Digital Twin</h1>
          <p className="text-xs text-neutral-400">
            Coordinates bound to backend telemetry entities ({telemetry.volunteers.length} volunteers,{" "}
            {telemetry.medical_teams.length} medical, {telemetry.security_teams.length} security)
          </p>
        </div>
        {telemetry.is_simulated && <StatusBadge label="Simulated Coordinates" variant="warning" />}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <aside className="glass-card p-5 rounded-3xl space-y-4 h-fit">
          <h2 className="text-xs font-mono uppercase tracking-widest text-neutral-400">Layer Visibility</h2>
          <div className="space-y-2.5">
            {Object.keys(filters).map((key) => (
              <label key={key} className="flex items-center gap-3 text-xs text-neutral-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters[key as keyof typeof filters]}
                  onChange={() =>
                    setFilters((prev) => ({ ...prev, [key]: !prev[key as keyof typeof filters] }))
                  }
                  className="rounded border-white/20 bg-neutral-900 text-neonCyan"
                />
                <span className="capitalize">{key}</span>
              </label>
            ))}
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2 text-[11px] text-neutral-400 font-mono">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-neonCyan inline-block" /> Volunteers
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-neonGreen inline-block" /> Medical Teams
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-neonYellow inline-block" /> Security Teams
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-400 inline-block" /> Concessions &amp; Facilities
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-neonRed inline-block" /> Active Incidents
            </div>
          </div>
        </aside>

        <div className="glass-card p-4 rounded-3xl lg:col-span-3 h-[500px] relative overflow-hidden bg-black/50">
          <svg className="w-full h-full" viewBox="0 0 800 500" role="img" aria-label="Stadium Digital Twin Coordinate Map">
            <defs>
              <radialGradient id="twin-heat-east" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#EF4444" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Stadium Bowl Geometry */}
            <ellipse cx="400" cy="250" rx="340" ry="200" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
            <ellipse cx="400" cy="250" rx="230" ry="130" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="2" />
            <rect x="300" y="175" width="200" height="150" fill="rgba(0,229,255,0.04)" stroke="rgba(0,229,255,0.25)" strokeWidth="2" rx="6" />
            <circle cx="400" cy="250" r="28" fill="none" stroke="rgba(0,229,255,0.25)" strokeWidth="2" />

            {/* Dynamic Gate Heatmap */}
            {(telemetry.crowd.gates["Gate B (East)"]?.load_percentage || 0) >= 80 && (
              <circle cx="650" cy="250" r="110" fill="url(#twin-heat-east)" />
            )}

            {/* Gate Nodes bound to Backend Gates */}
            {gateEntries.map(([gateName, gData]) => {
              const pos = gatePositions[gateName] || { x: 400, y: 250 };
              return (
                <g
                  key={gateName}
                  className="cursor-pointer"
                  onClick={() =>
                    setSelected({
                      id: gateName,
                      name: gateName,
                      type: "Ingress Gate",
                      status: `${gData.load_percentage}% load`,
                      extra: `Wait: ${gData.wait_time_mins}m`,
                    })
                  }
                >
                  <rect
                    x={pos.x - 58}
                    y={pos.y - 14}
                    width="116"
                    height="28"
                    rx="8"
                    fill="rgba(17,17,17,0.9)"
                    stroke={gData.load_percentage > 85 ? "#FF4136" : "rgba(255,255,255,0.2)"}
                  />
                  <text x={pos.x} y={pos.y + 4} fill="#F0F6FC" fontSize="10" textAnchor="middle" fontFamily="monospace">
                    {gateName.split(" ")[0]} {gateName.split(" ")[1]} ({gData.load_percentage}%)
                  </text>
                </g>
              );
            })}

            {/* Volunteers */}
            {filters.volunteers &&
              telemetry.volunteers.map((vol) => {
                const { x, y } = toSvgCoords(vol.lat, vol.lng);
                return (
                  <circle
                    key={vol.id}
                    cx={x}
                    cy={y}
                    r="5"
                    fill="#00E5FF"
                    className="cursor-pointer"
                    onClick={() =>
                      setSelected({
                        id: vol.id,
                        name: vol.name,
                        type: "Volunteer",
                        status: vol.status,
                        extra: `Languages: ${vol.languages.join(", ")} | Battery: ${vol.battery}%`,
                      })
                    }
                  />
                );
              })}

            {/* Medical Teams */}
            {filters.medical &&
              telemetry.medical_teams.map((med) => {
                const { x, y } = toSvgCoords(med.lat, med.lng);
                return (
                  <circle
                    key={med.id}
                    cx={x}
                    cy={y}
                    r="7"
                    fill="#22C55E"
                    className="cursor-pointer"
                    onClick={() =>
                      setSelected({ id: med.id, name: med.name, type: "Medical Team", status: med.status })
                    }
                  />
                );
              })}

            {/* Security Teams */}
            {filters.security &&
              telemetry.security_teams.map((sec) => {
                const { x, y } = toSvgCoords(sec.lat, sec.lng);
                return (
                  <circle
                    key={sec.id}
                    cx={x}
                    cy={y}
                    r="6"
                    fill="#F59E0B"
                    className="cursor-pointer"
                    onClick={() =>
                      setSelected({ id: sec.id, name: sec.name, type: "Security Team", status: sec.status })
                    }
                  />
                );
              })}

            {/* Concessions */}
            {filters.concessions &&
              telemetry.concessions.map((con) => {
                const { x, y } = toSvgCoords(con.lat || CENTER_LAT, con.lng || CENTER_LNG);
                return (
                  <rect
                    key={con.id}
                    x={x - 5}
                    y={y - 5}
                    width="10"
                    height="10"
                    rx="2"
                    fill="#C084FC"
                    className="cursor-pointer"
                    onClick={() =>
                      setSelected({
                        id: con.id,
                        name: con.name,
                        type: "Concession Stand",
                        status: `${con.queue_time_mins}m wait`,
                        extra: `Stock: ${con.stock_level}%`,
                      })
                    }
                  />
                );
              })}

            {/* Facilities (Parking / Washrooms) */}
            {filters.facilities &&
              (telemetry.facilities || []).map((fac) => {
                const { x, y } = toSvgCoords(fac.lat, fac.lng);
                return (
                  <rect
                    key={fac.id}
                    x={x - 5}
                    y={y - 5}
                    width="10"
                    height="10"
                    rx="2"
                    fill="#94A3B8"
                    className="cursor-pointer"
                    onClick={() =>
                      setSelected({ id: fac.id, name: fac.name, type: fac.type, status: fac.status })
                    }
                  />
                );
              })}

            {/* Active Incidents */}
            {filters.incidents &&
              telemetry.incidents.map((inc, idx) => (
                <g
                  key={inc.id}
                  className="cursor-pointer"
                  onClick={() =>
                    setSelected({
                      id: inc.id,
                      name: `${inc.category.toUpperCase()} Incident`,
                      type: inc.severity,
                      status: inc.status,
                      extra: inc.location,
                    })
                  }
                >
                  <circle cx={360 + idx * 35} cy={220} r="10" fill="#FF4136" stroke="#FFFFFF" strokeWidth="2" />
                  <text x={360 + idx * 35} y={224} fill="#FFFFFF" fontSize="10" textAnchor="middle" fontWeight="bold">
                    !
                  </text>
                </g>
              ))}
          </svg>

          {selected && (
            <div className="absolute bottom-4 left-4 glass-card p-4 rounded-2xl max-w-xs space-y-1.5 border border-white/15">
              <div className="flex justify-between items-center gap-4">
                <h3 className="font-outfit font-bold text-xs text-white">{selected.name}</h3>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close entity details"
                  className="text-xs text-neutral-400 hover:text-white"
                >
                  &times;
                </button>
              </div>
              <div className="text-[11px] text-neutral-300 font-mono space-y-0.5">
                <div>Type: {selected.type}</div>
                <div>ID: <span className="text-neonCyan">{selected.id}</span></div>
                <div>Status: <span className="text-white">{selected.status}</span></div>
                {selected.extra && <div>{selected.extra}</div>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
