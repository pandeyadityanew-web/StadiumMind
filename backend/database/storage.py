import json
import os
import sqlite3
import threading
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


class PersistentStorage:
    """Thread-safe SQLite persistence layer for incidents, audit logs, users, settings, and telemetry."""

    def __init__(self, db_path: str) -> None:
        self.db_path = db_path
        self._lock = threading.Lock()
        if db_path != ":memory:":
            parent = os.path.dirname(db_path)
            if parent:
                os.makedirs(parent, exist_ok=True)
        self._conn = sqlite3.connect(db_path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock:
            cur = self._conn.cursor()
            cur.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL,
                    password_hash TEXT NOT NULL,
                    role TEXT NOT NULL CHECK(role IN ('admin', 'operator', 'viewer')),
                    full_name TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS incidents (
                    id TEXT PRIMARY KEY,
                    category TEXT NOT NULL,
                    description TEXT NOT NULL,
                    location TEXT NOT NULL,
                    severity TEXT NOT NULL,
                    status TEXT NOT NULL CHECK(status IN ('pending_approval', 'approved_dispatched', 'in_progress', 'resolved', 'rejected')),
                    created_by TEXT NOT NULL,
                    approved_by TEXT,
                    approved_at TEXT,
                    resolved_by TEXT,
                    resolved_at TEXT,
                    dispatch_route_json TEXT NOT NULL,
                    recommended_responders_json TEXT NOT NULL,
                    timeline_json TEXT NOT NULL,
                    announcement_draft TEXT NOT NULL,
                    eta_seconds INTEGER NOT NULL DEFAULT 180,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS audit_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp TEXT NOT NULL,
                    actor TEXT NOT NULL,
                    role TEXT NOT NULL,
                    action TEXT NOT NULL,
                    resource_type TEXT NOT NULL,
                    resource_id TEXT,
                    details_json TEXT NOT NULL,
                    ip_address TEXT
                );

                CREATE TABLE IF NOT EXISTS user_settings (
                    username TEXT PRIMARY KEY,
                    high_contrast INTEGER NOT NULL DEFAULT 0,
                    font_size INTEGER NOT NULL DEFAULT 16,
                    screen_reader INTEGER NOT NULL DEFAULT 0,
                    reduced_motion INTEGER NOT NULL DEFAULT 0,
                    language TEXT NOT NULL DEFAULT 'en',
                    wheelchair_routing INTEGER NOT NULL DEFAULT 0,
                    ai_model TEXT NOT NULL DEFAULT 'Operations-Pro-1.0',
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS telemetry_snapshots (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp TEXT NOT NULL,
                    health_score INTEGER NOT NULL,
                    risk_score INTEGER NOT NULL,
                    avg_gate_load INTEGER NOT NULL,
                    carbon_saved_kg INTEGER NOT NULL,
                    energy_saved_kw INTEGER NOT NULL,
                    active_incidents_count INTEGER NOT NULL,
                    is_simulated INTEGER NOT NULL DEFAULT 1,
                    raw_json TEXT NOT NULL
                );
                """
            )
            self._conn.commit()

    # --- Users ---
    def upsert_user(self, username: str, password_hash: str, role: str, full_name: str) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO users (username, password_hash, role, full_name, created_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(username) DO UPDATE SET
                    password_hash = excluded.password_hash,
                    role = excluded.role,
                    full_name = excluded.full_name
                """,
                (username, password_hash, role, full_name, now),
            )
            self._conn.commit()

    def get_user(self, username: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            row = self._conn.execute(
                "SELECT id, username, password_hash, role, full_name, created_at FROM users WHERE username = ?",
                (username,),
            ).fetchone()
            return dict(row) if row else None

    def count_users(self) -> int:
        with self._lock:
            row = self._conn.execute("SELECT COUNT(*) AS cnt FROM users").fetchone()
            return int(row["cnt"]) if row else 0

    # --- Audit Logs ---
    def add_audit_log(
        self,
        actor: str,
        role: str,
        action: str,
        resource_type: str,
        resource_id: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None,
    ) -> int:
        now = datetime.now(timezone.utc).isoformat()
        with self._lock:
            cur = self._conn.execute(
                """
                INSERT INTO audit_logs (timestamp, actor, role, action, resource_type, resource_id, details_json, ip_address)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (now, actor, role, action, resource_type, resource_id, json.dumps(details or {}), ip_address),
            )
            self._conn.commit()
            return int(cur.lastrowid)

    def list_audit_logs(self, limit: int = 50) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
            result = []
            for row in rows:
                item = dict(row)
                item["details"] = json.loads(item.pop("details_json", "{}"))
                result.append(item)
            return result

    # --- Incidents ---
    def create_incident(self, incident: Dict[str, Any]) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO incidents (
                    id, category, description, location, severity, status,
                    created_by, approved_by, approved_at, resolved_by, resolved_at,
                    dispatch_route_json, recommended_responders_json, timeline_json,
                    announcement_draft, eta_seconds, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    incident["id"],
                    incident["category"],
                    incident["description"],
                    incident["location"],
                    incident["severity"],
                    incident.get("status", "pending_approval"),
                    incident["created_by"],
                    incident.get("approved_by"),
                    incident.get("approved_at"),
                    incident.get("resolved_by"),
                    incident.get("resolved_at"),
                    json.dumps(incident.get("dispatch_route", [])),
                    json.dumps(incident.get("recommended_responders", [])),
                    json.dumps(incident.get("timeline", [])),
                    incident.get("announcement_draft", ""),
                    int(incident.get("eta_seconds", 180)),
                    now,
                    now,
                ),
            )
            self._conn.commit()
        return self.get_incident(incident["id"])  # type: ignore[return-value]

    def _row_to_incident(self, row: sqlite3.Row) -> Dict[str, Any]:
        data = dict(row)
        data["dispatch_route"] = json.loads(data.pop("dispatch_route_json", "[]"))
        data["recommended_responders"] = json.loads(data.pop("recommended_responders_json", "[]"))
        data["timeline"] = json.loads(data.pop("timeline_json", "[]"))
        return data

    def get_incident(self, incident_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            row = self._conn.execute("SELECT * FROM incidents WHERE id = ?", (incident_id,)).fetchone()
            return self._row_to_incident(row) if row else None

    def list_incidents(self, include_resolved: bool = False) -> List[Dict[str, Any]]:
        with self._lock:
            if include_resolved:
                rows = self._conn.execute("SELECT * FROM incidents ORDER BY created_at DESC").fetchall()
            else:
                rows = self._conn.execute(
                    "SELECT * FROM incidents WHERE status NOT IN ('resolved', 'rejected') ORDER BY created_at DESC"
                ).fetchall()
            return [self._row_to_incident(r) for r in rows]

    def update_incident_status(
        self,
        incident_id: str,
        new_status: str,
        actor: str,
        timeline_entry: str,
    ) -> Optional[Dict[str, Any]]:
        existing = self.get_incident(incident_id)
        if not existing:
            return None
        now = datetime.now(timezone.utc).isoformat()
        timeline = existing["timeline"] + [f"{now} - {timeline_entry} (by {actor})"]
        approved_by = actor if new_status == "approved_dispatched" else existing.get("approved_by")
        approved_at = now if new_status == "approved_dispatched" else existing.get("approved_at")
        resolved_by = actor if new_status in ("resolved", "rejected") else existing.get("resolved_by")
        resolved_at = now if new_status in ("resolved", "rejected") else existing.get("resolved_at")

        with self._lock:
            self._conn.execute(
                """
                UPDATE incidents
                SET status = ?, approved_by = ?, approved_at = ?, resolved_by = ?, resolved_at = ?,
                    timeline_json = ?, updated_at = ?
                WHERE id = ?
                """,
                (new_status, approved_by, approved_at, resolved_by, resolved_at, json.dumps(timeline), now, incident_id),
            )
            self._conn.commit()
        return self.get_incident(incident_id)

    # --- User Settings ---
    def get_user_settings(self, username: str) -> Dict[str, Any]:
        with self._lock:
            row = self._conn.execute("SELECT * FROM user_settings WHERE username = ?", (username,)).fetchone()
            if not row:
                return {
                    "username": username,
                    "high_contrast": False,
                    "font_size": 16,
                    "screen_reader": False,
                    "reduced_motion": False,
                    "language": "en",
                    "wheelchair_routing": False,
                    "ai_model": "Operations-Pro-1.0",
                }
            data = dict(row)
            data["high_contrast"] = bool(data["high_contrast"])
            data["screen_reader"] = bool(data["screen_reader"])
            data["reduced_motion"] = bool(data["reduced_motion"])
            data["wheelchair_routing"] = bool(data["wheelchair_routing"])
            return data

    def save_user_settings(self, username: str, settings_payload: Dict[str, Any]) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO user_settings (
                    username, high_contrast, font_size, screen_reader, reduced_motion,
                    language, wheelchair_routing, ai_model, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(username) DO UPDATE SET
                    high_contrast = excluded.high_contrast,
                    font_size = excluded.font_size,
                    screen_reader = excluded.screen_reader,
                    reduced_motion = excluded.reduced_motion,
                    language = excluded.language,
                    wheelchair_routing = excluded.wheelchair_routing,
                    ai_model = excluded.ai_model,
                    updated_at = excluded.updated_at
                """,
                (
                    username,
                    int(bool(settings_payload.get("high_contrast", False))),
                    int(settings_payload.get("font_size", 16)),
                    int(bool(settings_payload.get("screen_reader", False))),
                    int(bool(settings_payload.get("reduced_motion", False))),
                    str(settings_payload.get("language", "en")),
                    int(bool(settings_payload.get("wheelchair_routing", False))),
                    str(settings_payload.get("ai_model", "Operations-Pro-1.0")),
                    now,
                ),
            )
            self._conn.commit()
        return self.get_user_settings(username)

    # --- Telemetry Snapshots ---
    def save_telemetry_snapshot(self, state: Dict[str, Any]) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO telemetry_snapshots (
                    timestamp, health_score, risk_score, avg_gate_load,
                    carbon_saved_kg, energy_saved_kw, active_incidents_count,
                    is_simulated, raw_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    now,
                    int(state.get("health_score", 0)),
                    int(state.get("risk_score", 0)),
                    int(state.get("crowd", {}).get("average_load", 0)),
                    int(state.get("sustainability", {}).get("carbon_saved_kg", 0)),
                    int(state.get("sustainability", {}).get("energy_saved_kw", 0)),
                    len(state.get("incidents", [])),
                    int(bool(state.get("is_simulated", True))),
                    json.dumps(state),
                ),
            )
            # Keep last 500 snapshots to prevent unbounded growth
            self._conn.execute(
                "DELETE FROM telemetry_snapshots WHERE id NOT IN (SELECT id FROM telemetry_snapshots ORDER BY id DESC LIMIT 500)"
            )
            self._conn.commit()

    def get_telemetry_aggregates(self, limit: int = 60) -> Dict[str, Any]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM telemetry_snapshots ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
            if not rows:
                return {"sample_count": 0}
            count = len(rows)
            avg_health = round(sum(r["health_score"] for r in rows) / count, 1)
            avg_risk = round(sum(r["risk_score"] for r in rows) / count, 1)
            avg_load = round(sum(r["avg_gate_load"] for r in rows) / count, 1)
            max_load = max(r["avg_gate_load"] for r in rows)
            min_health = min(r["health_score"] for r in rows)
            latest = dict(rows[0])
            return {
                "sample_count": count,
                "avg_health_score": avg_health,
                "min_health_score": min_health,
                "avg_risk_score": avg_risk,
                "avg_gate_load": avg_load,
                "peak_gate_load": max_load,
                "latest_carbon_saved_kg": latest["carbon_saved_kg"],
                "latest_energy_saved_kw": latest["energy_saved_kw"],
                "latest_timestamp": latest["timestamp"],
            }
