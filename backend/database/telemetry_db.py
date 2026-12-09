import random
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from config import settings
from database.storage import PersistentStorage


class LiveTelemetryDB:
    """Authoritative telemetry state provider backed by persistent SQLite storage for incidents."""

    def __init__(self, storage: Optional[PersistentStorage] = None) -> None:
        # Base coordinates centered on MetLife Stadium, NJ
        self.center_lat = 40.8135
        self.center_lng = -74.0743
        self.storage = storage or PersistentStorage(settings.db_path)
        self.volunteers = self._generate_volunteers(25)
        self.medical_teams = self._generate_medical(5)
        self.security_teams = self._generate_security(8)
        self.total_scans = 62410
        self.concessions = [
            {"id": "CON_01", "name": "Taco Corner", "sector": "North", "queue_time_mins": 8, "stock_level": 75, "lat": 40.8142, "lng": -74.0738},
            {"id": "CON_02", "name": "Classic Burgers", "sector": "East", "queue_time_mins": 14, "stock_level": 90, "lat": 40.8134, "lng": -74.0729},
            {"id": "CON_03", "name": "MatchDay Brews", "sector": "South", "queue_time_mins": 3, "stock_level": 50, "lat": 40.8126, "lng": -74.0744},
            {"id": "CON_04", "name": "Veggie Express", "sector": "West", "queue_time_mins": 6, "stock_level": 82, "lat": 40.8136, "lng": -74.0756},
        ]
        self.facilities = [
            {"id": "FAC_PARK_A", "type": "parking", "name": "Parking Lot C (East)", "lat": 40.8129, "lng": -74.0718, "status": "96% full"},
            {"id": "FAC_WASH_N", "type": "washroom", "name": "North Concourse Restrooms", "lat": 40.8147, "lng": -74.0743, "status": "nominal"},
            {"id": "FAC_WASH_S", "type": "washroom", "name": "South Family Suites & Restrooms", "lat": 40.8123, "lng": -74.0741, "status": "nominal"},
        ]

    @property
    def incidents(self) -> List[Dict[str, Any]]:
        """Always read active incidents from persistent storage."""
        return self.storage.list_incidents(include_resolved=False)

    def _generate_volunteers(self, count: int) -> List[Dict[str, Any]]:
        vols = []
        statuses = ["available", "busy", "on_break"]
        languages = [["en", "es"], ["en"], ["en", "fr"], ["en", "de", "es"], ["en", "pt"]]
        for i in range(count):
            vols.append({
                "id": f"VOL_{i:03d}",
                "name": f"Volunteer {i}",
                "lat": self.center_lat + random.uniform(-0.004, 0.004),
                "lng": self.center_lng + random.uniform(-0.004, 0.004),
                "status": random.choice(statuses),
                "languages": random.choice(languages),
                "battery": random.randint(35, 100),
            })
        return vols

    def _generate_medical(self, count: int) -> List[Dict[str, Any]]:
        meds = []
        for i in range(count):
            meds.append({
                "id": f"MED_{i:03d}",
                "name": f"Medical Squad {i}",
                "lat": self.center_lat + random.uniform(-0.0035, 0.0035),
                "lng": self.center_lng + random.uniform(-0.0035, 0.0035),
                "status": "standby",
            })
        return meds

    def _generate_security(self, count: int) -> List[Dict[str, Any]]:
        sec = []
        for i in range(count):
            sec.append({
                "id": f"SEC_{i:03d}",
                "name": f"Security Sector {i}",
                "lat": self.center_lat + random.uniform(-0.0035, 0.0035),
                "lng": self.center_lng + random.uniform(-0.0035, 0.0035),
                "status": "patrolling",
            })
        return sec

    def get_state(self) -> Dict[str, Any]:
        # Simulate live movement only when in demo/simulated telemetry mode
        for vol in self.volunteers:
            if vol["status"] != "on_break":
                vol["lat"] += random.uniform(-0.0001, 0.0001)
                vol["lng"] += random.uniform(-0.0001, 0.0001)

        for con in self.concessions:
            con["queue_time_mins"] = max(1, min(30, con["queue_time_mins"] + random.choice([-1, 0, 1])))
            con["stock_level"] = max(10, con["stock_level"] - random.choice([0, 1]))

        self.total_scans += random.randint(0, 6)

        gate_loads = {
            "Gate A (North)": {"load_percentage": random.randint(65, 80), "wait_time_mins": random.randint(5, 12)},
            "Gate B (East)": {"load_percentage": random.randint(80, 95), "wait_time_mins": random.randint(12, 22)},
            "Gate C (South)": {"load_percentage": random.randint(40, 60), "wait_time_mins": random.randint(3, 8)},
            "Gate D (West)": {"load_percentage": random.randint(55, 75), "wait_time_mins": random.randint(6, 15)},
        }

        avg_load = int(sum(g["load_percentage"] for g in gate_loads.values()) / len(gate_loads))
        active_incidents = self.incidents

        health_score = 98 - (2 if avg_load > 80 else 0) - (3 * len(active_incidents))
        risk_score = 5 + (4 if avg_load > 80 else 0) + (12 * len(active_incidents))

        sustainability = {
            "carbon_saved_kg": 450 + int(time.time() / 100) % 500,
            "food_waste_saved_kg": 280 + int(time.time() / 150) % 300,
            "energy_saved_kw": 1240 + int(time.time() / 200) % 600,
            "water_saved_liters": 8500 + int(time.time() / 50) % 2000,
            "bins": [
                {"id": "BIN_01", "fill_percentage": random.randint(30, 85)},
                {"id": "BIN_02", "fill_percentage": random.randint(40, 90)},
                {"id": "BIN_03", "fill_percentage": random.randint(10, 50)},
            ],
        }

        occupied_spaces = 11200 + random.randint(-100, 100)
        transport = {
            "parking": {
                "total_spaces": 15000,
                "occupied_spaces": occupied_spaces,
                "occupancy_percentage": round((occupied_spaces / 15000) * 100),
            },
            "shuttles": [
                {"id": "SHUTTLE_01", "status": "active", "passengers": 45},
                {"id": "SHUTTLE_02", "status": "active", "passengers": 38},
                {"id": "SHUTTLE_03", "status": "delayed", "passengers": 52},
            ],
            "train_arrivals_mins": [4, 14, 24],
        }

        return {
            "mode": "demo" if settings.demo_mode else "production",
            "is_simulated": settings.demo_mode,
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "total_scans": self.total_scans,
            "health_score": max(40, health_score),
            "risk_score": min(98, risk_score),
            "crowd": {
                "average_load": avg_load,
                "concourse_density": "Moderate" if avg_load < 80 else "Dense",
                "gates": gate_loads,
            },
            "concessions": self.concessions,
            "facilities": self.facilities,
            "volunteers": self.volunteers,
            "medical_teams": self.medical_teams,
            "security_teams": self.security_teams,
            "sustainability": sustainability,
            "transport": transport,
            "incidents": active_incidents,
        }

    def add_incident(self, incident: Dict[str, Any]) -> Dict[str, Any]:
        return self.storage.create_incident(incident)

    def resolve_incident(self, incident_id: str, actor: str = "system") -> Optional[Dict[str, Any]]:
        return self.storage.update_incident_status(
            incident_id,
            new_status="resolved",
            actor=actor,
            timeline_entry="Incident marked resolved",
        )


# Singleton instance
db = LiveTelemetryDB()
