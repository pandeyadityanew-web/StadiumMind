import os
import sys
import unittest

# Adjust path to import backend modules
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from database.storage import PersistentStorage
from database.telemetry_db import LiveTelemetryDB


class TestStadiumMindBackend(unittest.TestCase):
    def setUp(self):
        self.storage = PersistentStorage(":memory:")
        self.db = LiveTelemetryDB(storage=self.storage)

    def test_database_initialization(self):
        self.assertEqual(len(self.db.volunteers), 25)
        self.assertEqual(len(self.db.medical_teams), 5)
        self.assertEqual(len(self.db.security_teams), 8)
        self.assertEqual(len(self.db.incidents), 0)

    def test_state_generation(self):
        state = self.db.get_state()
        self.assertIn("health_score", state)
        self.assertIn("risk_score", state)
        self.assertIn("crowd", state)
        self.assertIn("sustainability", state)
        self.assertIn("transport", state)
        self.assertIn("mode", state)
        self.assertIn("is_simulated", state)
        self.assertGreater(state["health_score"], 40)
        self.assertLess(state["risk_score"], 100)

    def test_incident_simulation(self):
        initial_state = self.db.get_state()

        self.db.add_incident({
            "id": "INC_TEST_001",
            "category": "security",
            "description": "Test override drill active.",
            "location": "Sector 4 Corridor C",
            "severity": "CRITICAL",
            "status": "pending_approval",
            "created_by": "test_operator",
        })

        new_state = self.db.get_state()
        self.assertEqual(len(new_state["incidents"]), 1)
        self.assertLess(new_state["health_score"], initial_state["health_score"])
        self.assertGreater(new_state["risk_score"], initial_state["risk_score"])


if __name__ == "__main__":
    unittest.main()
