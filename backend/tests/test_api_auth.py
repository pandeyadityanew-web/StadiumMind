import os
import sys

import pytest
from fastapi.testclient import TestClient

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

import main
from auth import hash_password
from config import settings
from database.storage import PersistentStorage


@pytest.fixture()
def client(tmp_path):
    db_file = str(tmp_path / "test_auth.db")
    test_storage = PersistentStorage(db_file)
    main.db.storage = test_storage
    main.rate_limiter.reset()

    # Seed test users directly in isolated test DB
    test_storage.upsert_user("op_alice", hash_password("StrongPass!123"), "operator", "Alice Operator")
    test_storage.upsert_user("admin_bob", hash_password("AdminPass!456"), "admin", "Bob Admin")
    test_storage.upsert_user("view_carol", hash_password("ViewerPass!789"), "viewer", "Carol Viewer")

    with TestClient(main.app) as c:
        yield c


def _login(client: TestClient, username: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"username": username, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]


def test_health_endpoint_is_public(client: TestClient):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "healthy"
    assert "mode" in data


def test_unauthenticated_requests_rejected(client: TestClient):
    assert client.get("/api/v1/telemetry").status_code == 401
    assert client.post("/api/v1/copilot", json={"query": "gate"}).status_code == 401
    assert client.get("/api/v1/settings").status_code == 401
    assert client.post("/api/v1/simulator", json={"scenario_type": "gate_closure"}).status_code == 401


def test_login_and_audit_log(client: TestClient):
    bad = client.post("/api/v1/auth/login", json={"username": "op_alice", "password": "wrongpassword"})
    assert bad.status_code == 401

    token = _login(client, "op_alice", "StrongPass!123")
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["username"] == "op_alice"
    assert me.json()["role"] == "operator"
    assert me.json()["is_demo"] is False

    logs = client.get("/api/v1/audit-logs", headers={"Authorization": f"Bearer {token}"})
    assert logs.status_code == 200
    actions = [entry["action"] for entry in logs.json()["logs"]]
    assert "AUTH_LOGIN_FAILED" in actions
    assert "AUTH_LOGIN_SUCCESS" in actions


def test_rbac_enforcement(client: TestClient):
    viewer_token = _login(client, "view_carol", "ViewerPass!789")
    operator_token = _login(client, "op_alice", "StrongPass!123")
    admin_token = _login(client, "admin_bob", "AdminPass!456")

    # Viewer can read telemetry & incidents
    assert client.get("/api/v1/telemetry", headers={"Authorization": f"Bearer {viewer_token}"}).status_code == 200
    assert (
        client.get("/api/v1/emergency/incidents", headers={"Authorization": f"Bearer {viewer_token}"}).status_code
        == 200
    )

    # Viewer cannot trigger emergency, run simulator, read audit logs, or create users
    assert (
        client.post(
            "/api/v1/emergency/trigger",
            headers={"Authorization": f"Bearer {viewer_token}"},
            json={"category": "medical", "description": "Test", "location_label": "Gate A", "severity": "HIGH"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/simulator",
            headers={"Authorization": f"Bearer {viewer_token}"},
            json={"scenario_type": "gate_closure"},
        ).status_code
        == 403
    )
    assert client.get("/api/v1/audit-logs", headers={"Authorization": f"Bearer {viewer_token}"}).status_code == 403

    # Operator cannot create users (admin only)
    assert (
        client.post(
            "/api/v1/auth/users",
            headers={"Authorization": f"Bearer {operator_token}"},
            json={"username": "new_u", "password": "Password123!", "role": "viewer", "full_name": "New User"},
        ).status_code
        == 403
    )

    # Admin can create users
    create_res = client.post(
        "/api/v1/auth/users",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"username": "new_u", "password": "Password123!", "role": "viewer", "full_name": "New User"},
    )
    assert create_res.status_code == 201


def test_demo_session_respects_demo_mode_flag(client: TestClient):
    orig = settings.demo_mode
    try:
        settings.demo_mode = True
        res = client.post("/api/v1/auth/demo-session", json={"role": "operator"})
        assert res.status_code == 200
        assert res.json()["user"]["is_demo"] is True

        settings.demo_mode = False
        blocked = client.post("/api/v1/auth/demo-session", json={"role": "operator"})
        assert blocked.status_code == 403
    finally:
        settings.demo_mode = orig
