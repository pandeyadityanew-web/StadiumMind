export type UserRole = "admin" | "operator" | "viewer";

export interface UserSession {
  username: string;
  role: UserRole;
  full_name: string;
  is_demo: boolean;
}

export interface GateData {
  load_percentage: number;
  wait_time_mins: number;
}

export interface ConcessionData {
  id: string;
  name: string;
  sector?: string;
  queue_time_mins: number;
  stock_level: number;
  lat?: number;
  lng?: number;
}

export interface FacilityData {
  id: string;
  type: "parking" | "washroom" | string;
  name: string;
  lat: number;
  lng: number;
  status: string;
}

export interface VolunteerData {
  id: string;
  name: string;
  lat: number;
  lng: number;
  status: string;
  languages: string[];
  battery: number;
}

export interface TeamData {
  id: string;
  name: string;
  lat: number;
  lng: number;
  status: string;
}

export type IncidentStatus =
  | "pending_approval"
  | "approved_dispatched"
  | "in_progress"
  | "resolved"
  | "rejected";

export interface IncidentData {
  id: string;
  category: string;
  description: string;
  location: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | string;
  status: IncidentStatus;
  created_by: string;
  approved_by?: string | null;
  approved_at?: string | null;
  resolved_by?: string | null;
  resolved_at?: string | null;
  dispatch_route: string[];
  recommended_responders: string[];
  timeline: string[];
  announcement_draft: string;
  eta_seconds: number;
  created_at: string;
  updated_at: string;
}

export interface TelemetryState {
  mode: "demo" | "production";
  is_simulated: boolean;
  updated_at: string;
  total_scans: number;
  health_score: number;
  risk_score: number;
  crowd: {
    average_load: number;
    concourse_density: string;
    gates: Record<string, GateData>;
  };
  concessions: ConcessionData[];
  facilities: FacilityData[];
  volunteers: VolunteerData[];
  medical_teams: TeamData[];
  security_teams: TeamData[];
  sustainability: {
    carbon_saved_kg: number;
    food_waste_saved_kg: number;
    energy_saved_kw: number;
    water_saved_liters: number;
    bins: { id: string; fill_percentage: number }[];
  };
  transport: {
    parking: {
      total_spaces: number;
      occupied_spaces: number;
      occupancy_percentage: number;
    };
    shuttles: { id: string; status: string; passengers: number }[];
    train_arrivals_mins: number[];
  };
  incidents: IncidentData[];
}

export interface CopilotResult {
  query: string;
  language: string;
  is_simulated: boolean;
  navigation: string;
  eta: string;
  crowd_level: string;
  suggested_route: string[];
  food: string;
  accessibility: string;
  warnings: string[];
  sources: string;
  consolidated_summary: string;
}

export interface GateProjection {
  observed_load_pct: number;
  projected_load_pct: number;
  observed_wait_mins: number;
  projected_wait_mins: number;
  projected_status: string;
}

export interface SimulationResult {
  scenario_summary: string;
  custom_notes: string;
  observations: {
    observed_health_score: number;
    observed_risk_score: number;
    observed_avg_gate_load_pct: number;
    telemetry_is_simulated: boolean;
  };
  projections: {
    projected_health_score: number;
    stadium_health_impact_delta: number;
    projected_risk_score: number;
    projected_avg_gate_load_pct: number;
    risk_level: string;
    gate_breakdown: Record<string, GateProjection>;
  };
  consequences: string[];
  recommended_mitigations: string[];
  model_assumptions: string[];
}

export interface ReportsSummary {
  is_simulated: boolean;
  generated_at: string;
  aggregates: {
    sample_count: number;
    avg_health_score?: number;
    min_health_score?: number;
    avg_risk_score?: number;
    avg_gate_load?: number;
    peak_gate_load?: number;
    latest_carbon_saved_kg?: number;
    latest_energy_saved_kw?: number;
    latest_timestamp?: string;
  };
  incident_stats: {
    total: number;
    active: number;
    resolved: number;
  };
  crowd_report: string;
  volunteer_report: string;
  security_report: string;
  sustainability_report: string;
  organizer_report: string;
}

export interface UserSettings {
  username?: string;
  high_contrast: boolean;
  font_size: number;
  screen_reader: boolean;
  reduced_motion: boolean;
  language: "en" | "es" | "fr" | "de" | "pt";
  wheelchair_routing: boolean;
  ai_model: "Operations-Pro-1.0" | "Operations-Ultra-2.0";
}

export interface AuditLogEntry {
  id: number;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  resource_type: string;
  resource_id?: string | null;
  details: Record<string, unknown>;
  ip_address?: string | null;
}

export interface ToastNotification {
  id: number;
  title: string;
  message: string;
  type: "info" | "warning" | "danger" | "success";
}
