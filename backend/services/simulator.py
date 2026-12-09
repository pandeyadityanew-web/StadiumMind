from typing import Any, Dict, List


def run_explainable_simulation(
    scenario_type: str,
    target_sector: str,
    crowd_surge_pct: int,
    gate_closure_count: int,
    weather_severity: str,
    custom_notes: str,
    current_state: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Transparent, deterministic queueing & capacity impact model.
    Separates current observed telemetry from modeled projections and explicitly
    lists model assumptions without inventing arbitrary confidence scores.
    """
    gates: Dict[str, Dict[str, Any]] = current_state.get("crowd", {}).get("gates", {})
    observed_avg_load = int(current_state.get("crowd", {}).get("average_load", 65))
    observed_health = int(current_state.get("health_score", 95))
    observed_risk = int(current_state.get("risk_score", 12))
    total_gates = max(1, len(gates))
    open_gates = max(1, total_gates - gate_closure_count)

    # Explicit redistribution factor when gates close
    redistribution_multiplier = total_gates / open_gates
    surge_multiplier = 1.0 + (crowd_surge_pct / 100.0)
    weather_penalty = {"clear": 0, "rain": 12, "severe_storm": 24}.get(weather_severity, 0)

    projected_gate_loads: Dict[str, Dict[str, Any]] = {}
    consequences: List[str] = []
    mitigations: List[str] = []

    for idx, (gate_name, g_data) in enumerate(gates.items()):
        base_load = int(g_data.get("load_percentage", 60))
        base_wait = int(g_data.get("wait_time_mins", 8))

        is_closed = idx < gate_closure_count or (
            target_sector != "all" and target_sector.lower() in gate_name.lower() and scenario_type == "gate_closure"
        )
        if is_closed:
            projected_load = 0
            projected_wait = 0
            status = "CLOSED (Simulated)"
        else:
            projected_load = min(100, round(base_load * redistribution_multiplier * surge_multiplier + (weather_penalty * 0.5)))
            # Non-linear M/M/1-inspired queue growth above 80% utilization
            congestion_factor = 1.0 + max(0, projected_load - 75) * 0.08
            projected_wait = round(base_wait * redistribution_multiplier * surge_multiplier * congestion_factor)
            status = "CRITICAL" if projected_load >= 90 else ("ELEVATED" if projected_load >= 75 else "NOMINAL")

        projected_gate_loads[gate_name] = {
            "observed_load_pct": base_load,
            "projected_load_pct": projected_load,
            "observed_wait_mins": base_wait,
            "projected_wait_mins": projected_wait,
            "projected_status": status,
        }

    active_projected_loads = [v["projected_load_pct"] for v in projected_gate_loads.values() if v["projected_status"] != "CLOSED (Simulated)"]
    projected_avg_load = round(sum(active_projected_loads) / max(1, len(active_projected_loads)))

    health_delta = -max(0, round((projected_avg_load - observed_avg_load) * 0.45) + weather_penalty // 2 + (gate_closure_count * 4))
    projected_health = max(35, observed_health + health_delta)
    projected_risk = min(98, observed_risk + abs(health_delta) + (gate_closure_count * 6))

    if gate_closure_count > 0:
        consequences.append(
            f"Closing {gate_closure_count} of {total_gates} ingress gates redistributes flow by {redistribution_multiplier:.2f}x across remaining checkpoints."
        )
        mitigations.append("Reassign 4–6 roaming volunteers from closed gate perimeter to adjacent active turnstiles.")
    if crowd_surge_pct > 0:
        consequences.append(
            f"A +{crowd_surge_pct}% ingress surge raises mean gate utilization from {observed_avg_load}% (observed) to {projected_avg_load}% (projected)."
        )
        mitigations.append("Activate pre-gate queue metering and broadcast alternative gate wait times via Fan Copilot.")
    if weather_severity != "clear":
        consequences.append(
            f"Weather condition '{weather_severity}' shifts concourse occupancy indoors (+{weather_penalty} risk index points) and slows shuttle turnaround."
        )
        mitigations.append("Open covered concourse overflow corridors and increase custodial/drainage patrol frequency.")
    if not consequences:
        consequences.append("Baseline parameters maintained; projected gate utilization remains aligned with current observations.")
        mitigations.append("Maintain standard staffing posture and continue 5-second telemetry monitoring.")

    risk_level = "CRITICAL" if projected_risk >= 70 else ("HIGH" if projected_risk >= 45 else ("MEDIUM" if projected_risk >= 25 else "LOW"))

    return {
        "scenario_summary": f"{scenario_type.replace('_', ' ').title()} | Sector: {target_sector} | Surge: +{crowd_surge_pct}% | Closed Gates: {gate_closure_count} | Weather: {weather_severity}",
        "custom_notes": custom_notes,
        "observations": {
            "observed_health_score": observed_health,
            "observed_risk_score": observed_risk,
            "observed_avg_gate_load_pct": observed_avg_load,
            "telemetry_is_simulated": bool(current_state.get("is_simulated", True)),
        },
        "projections": {
            "projected_health_score": projected_health,
            "stadium_health_impact_delta": health_delta,
            "projected_risk_score": projected_risk,
            "projected_avg_gate_load_pct": projected_avg_load,
            "risk_level": risk_level,
            "gate_breakdown": projected_gate_loads,
        },
        "consequences": consequences,
        "recommended_mitigations": mitigations,
        "model_assumptions": [
            "Uniform fan redistribution across remaining open gates (no dynamic external transit diversion).",
            "Queue wait-time amplification uses a piecewise-linear penalty (+8% per utilization point above 75%).",
            "Weather penalties assume covered concourse shelter migration without stadium evacuation.",
            "Deterministic capacity model — no fabricated statistical confidence percentage is claimed.",
        ],
    }
