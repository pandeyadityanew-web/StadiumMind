import os
import sys

import pytest
from fastapi.testclient import TestClient

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

import main
from auth import hash_password
from database.storage import PersistentStorage


@pytest.fixture()
def auth_client(tmp_path):
    db_file = str(tmp_path / "test_emergency.db")
    storage = PersistentStorage(db_file)
    main.db.storage = storage
    main.rate_limiter.reset()
    storage.upsert_user("op_lead", hash_password("OpSecret!123"), "operator", "Lead Operator")

    with TestClient(main.app) as c:
        res = c.post("/api/v1/auth/login", json={"username": "op_lead", "password": "OpSecret!123"})
        token = res.json()["access_token"]
        yield c, {"Authorization": f"Bearer {token}"}, db_file


def test_emergency_persistent_lifecycle_with_human_approval(auth_client):
    client, headers, db_file = auth_client

    # 1. Trigger creates incident in pending_approval
    trig = client.post(
        "/api/v1/emergency/trigger",
        headers=headers,
        json={
            "category": "medical",
            "description": "Fan fainted near Gate B",
            "location_label": "Gate B Concourse",
            "severity": "CRITICAL",
        },
    )
    assert trig.status_code == 201
    inc = trig.json()
    inc_id = inc["id"]
    assert inc["status"] == "pending_approval"
    assert inc["created_by"] == "op_lead"

    # 2. Approve transitions to approved_dispatched
    app_res = client.post(f"/api/v1/emergency/{inc_id}/approve", headers=headers)
    assert app_res.status_code == 200
    assert app_res.json()["status"] == "approved_dispatched"
    assert app_res.json()["approved_by"] == "op_lead"

    # 3. Double approve is rejected (409)
    dup_res = client.post(f"/api/v1/emergency/{inc_id}/approve", headers=headers)
    assert dup_res.status_code == 409

    # 4. Resolve transitions to resolved
    res_res = client.post(f"/api/v1/emergency/resolve/{inc_id}", headers=headers)
    assert res_res.status_code == 200
    assert res_res.json()["status"] == "resolved"
    assert res_res.json()["resolved_by"] == "op_lead"

    # 5. Verify persistence across fresh storage instance
    reloaded = PersistentStorage(db_file).get_incident(inc_id)
    assert reloaded is not None
    assert reloaded["status"] == "resolved"
    assert len(reloaded["timeline"]) == 3


def test_emergency_rejection_lifecycle(auth_client):
    client, headers, _ = auth_client
    trig = client.post(
        "/api/v1/emergency/trigger",
        headers=headers,
        json={
            "category": "fire",
            "description": "False smoke trigger",
            "location_label": "Section 202",
            "severity": "HIGH",
        },
    )
    inc_id = trig.json()["id"]
    rej = client.post(f"/api/v1/emergency/{inc_id}/reject", headers=headers)
    assert rej.status_code == 200
    assert rej.json()["status"] == "rejected"
