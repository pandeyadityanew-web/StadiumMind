import json
import os
import sys

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

import main
from auth import hash_password
from database.storage import PersistentStorage


@pytest.fixture()
def env_client(tmp_path):
    db_file = str(tmp_path / "test_ws_telemetry.db")
    storage = PersistentStorage(db_file)
    main.db.storage = storage
    main.rate_limiter.reset()
    storage.upsert_user("op_ws", hash_password("WsSecret!123"), "operator", "WS Operator")

    with TestClient(main.app) as c:
        res = c.post("/api/v1/auth/login", json={"username": "op_ws", "password": "WsSecret!123"})
        token = res.json()["access_token"]
        yield c, token


def test_websocket_requires_token(env_client):
    client, _ = env_client
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/ws/telemetry"):
            pass


def test_websocket_streams_telemetry_and_pong(env_client):
    client, token = env_client
    with client.websocket_connect(f"/ws/telemetry?token={token}") as ws:
        initial = json.loads(ws.receive_text())
        assert "health_score" in initial
        assert "crowd" in initial
        assert "is_simulated" in initial

        ws.send_text("ping")
        pong = json.loads(ws.receive_text())
        assert pong == {"type": "pong"}


def test_telemetry_consistency_and_copilot_integration(env_client):
    client, token = env_client
    headers = {"Authorization": f"Bearer {token}"}

    tel = client.get("/api/v1/telemetry", headers=headers).json()
    gates = tel["crowd"]["gates"]
    expected_avg = int(sum(g["load_percentage"] for g in gates.values()) / len(gates))
    assert tel["crowd"]["average_load"] == expected_avg

    copilot = client.post(
        "/api/v1/copilot",
        headers=headers,
        json={"query": "Route to Section 112", "language": "es", "accessibility_profile": {"requires_wheelchair": True}},
    )
    assert copilot.status_code == 200
    body = copilot.json()
    assert "Elevator Corridor B" in body["suggested_route"]
    assert body["language"] == "es"


def test_explainable_simulator_and_reports_and_settings(env_client):
    client, token = env_client
    headers = {"Authorization": f"Bearer {token}"}

    sim = client.post(
        "/api/v1/simulator",
        headers=headers,
        json={
            "scenario_type": "gate_closure",
            "target_sector": "Gate B",
            "crowd_surge_pct": 25,
            "gate_closure_count": 1,
            "weather_severity": "rain",
        },
    )
    assert sim.status_code == 200
    sim_data = sim.json()
    assert "observations" in sim_data
    assert "projections" in sim_data
    assert len(sim_data["model_assumptions"]) >= 3
    # Ensure no invented prediction confidence score
    assert "confidence" not in sim_data["projections"]

    rep = client.post("/api/v1/reports/generate", headers=headers)
    assert rep.status_code == 200
    assert rep.json()["aggregates"]["sample_count"] >= 1

    put_settings = client.put(
        "/api/v1/settings",
        headers=headers,
        json={
            "high_contrast": True,
            "font_size": 18,
            "screen_reader": False,
            "reduced_motion": True,
            "language": "fr",
            "wheelchair_routing": True,
            "ai_model": "Operations-Ultra-2.0",
        },
    )
    assert put_settings.status_code == 200
    get_settings = client.get("/api/v1/settings", headers=headers)
    assert get_settings.status_code == 200
    assert get_settings.json()["reduced_motion"] is True
    assert get_settings.json()["language"] == "fr"
