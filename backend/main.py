import asyncio
import json
import os
import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator

from agents.orchestrator import StadiumMindAgentSystem
from auth import (
    DEMO_VIEWER_EMAIL,
    bootstrap_users_from_env,
    create_access_token,
    decode_access_token,
    get_current_user,
    hash_password,
    require_role,
    seed_demo_viewer,
    verify_password,
)
from config import settings
from database.telemetry_db import db
from logging_config import configure_logging
from middleware.rate_limit import SlidingWindowRateLimiter, rate_limit_middleware
from services.simulator import run_explainable_simulation

logger = configure_logging()
rate_limiter = SlidingWindowRateLimiter(max_requests_per_minute=settings.rate_limit_per_minute)
agent_system = StadiumMindAgentSystem()


def sanitize_input(text: Optional[str], max_length: int = 500) -> str:
    if not text:
        return ""
    cleaned = text.strip()[:max_length]
    return (
        cleaned.replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
        .replace("'", "&#x27;")
    )


# --- Connection Manager ---
class ConnectionManager:
    def __init__(self) -> None:
        self.active_connections: List[WebSocket] = []
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            self.active_connections.append(websocket)
        logger.info("WebSocket client connected", extra={"actor": "ws", "role": "stream"})

    async def disconnect(self, websocket: WebSocket) -> None:
        async with self._lock:
            if websocket in self.active_connections:
                self.active_connections.remove(websocket)
        logger.info("WebSocket client disconnected")

    async def broadcast(self, message: str) -> None:
        async with self._lock:
            connections_snapshot = list(self.active_connections)

        dead_connections: List[WebSocket] = []
        for connection in connections_snapshot:
            try:
                await connection.send_text(message)
            except Exception:
                dead_connections.append(connection)

        if dead_connections:
            async with self._lock:
                for dead in dead_connections:
                    if dead in self.active_connections:
                        self.active_connections.remove(dead)


manager = ConnectionManager()


async def broadcast_telemetry_loop() -> None:
    logger.info("Starting background telemetry loop")
    tick = 0
    while True:
        try:
            state = db.get_state()
            # Persist a snapshot every 3rd tick (15s) for real report aggregations
            if tick % 3 == 0:
                db.storage.save_telemetry_snapshot(state)
            tick += 1
            await manager.broadcast(json.dumps(state))
        except asyncio.CancelledError:
            logger.info("Telemetry background loop cancelled cleanly")
            break
        except Exception as exc:
            logger.error(f"Error in telemetry loop: {exc}")
        await asyncio.sleep(5)


@asynccontextmanager
async def lifespan(app: FastAPI):
    bootstrap_users_from_env(db.storage)
    seed_demo_viewer(db.storage)
    # Seed an initial telemetry snapshot so reports always have >= 1 baseline sample
    db.storage.save_telemetry_snapshot(db.get_state())
    telemetry_task = asyncio.create_task(broadcast_telemetry_loop())
    app.state.telemetry_task = telemetry_task
    yield
    telemetry_task.cancel()
    try:
        await telemetry_task
    except asyncio.CancelledError:
        pass


app = FastAPI(
    title="StadiumMind API",
    description="The AI Operating System API for Stadium Operations",
    version="2.0.0",
    lifespan=lifespan,
)

# Restrict CORS to configured origins only
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
)


@app.middleware("http")
async def security_and_logging_middleware(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID", uuid.uuid4().hex[:12])
    start = time.perf_counter()

    response = await rate_limit_middleware(request, call_next, rate_limiter)

    duration_ms = round((time.perf_counter() - start) * 1000, 2)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline'; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: https:; "
        "connect-src 'self' ws: wss: https: http:;"
    )

    user = getattr(request.state, "user", None)
    logger.info(
        "HTTP request processed",
        extra={
            "request_id": request_id,
            "method": request.method,
            "path": request.url.path,
            "status_code": response.status_code,
            "duration_ms": duration_ms,
            "actor": user.get("sub") if user else "anonymous",
            "role": user.get("role") if user else "none",
        },
    )
    return response


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled operational exception on {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal operational error occurred.", "code": "INTERNAL_ERROR"},
    )


# --- Pydantic Schemas ---
class LoginRequest(BaseModel):
    email: Optional[str] = Field(default=None, min_length=2, max_length=128)
    username: Optional[str] = Field(default=None, min_length=2, max_length=128)
    password: str = Field(..., min_length=4, max_length=128)

    @model_validator(mode="after")
    def require_identifier(self):
        if not (self.email or self.username):
            raise ValueError("Either email or username must be provided.")
        return self


class CreateUserRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64, pattern="^[a-zA-Z0-9_.-]+$")
    password: str = Field(..., min_length=8, max_length=128)
    role: Literal["admin", "operator", "viewer"]
    full_name: str = Field(..., min_length=2, max_length=100)


class CopilotRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=1000)
    image_data: Optional[str] = Field(default=None, max_length=200000)
    language: Literal["en", "es", "fr", "de", "pt"] = "en"
    accessibility_profile: Optional[Dict[str, Any]] = None


class SimulationRequest(BaseModel):
    scenario_type: Literal["gate_closure", "crowd_surge", "weather_event", "custom"] = "gate_closure"
    target_sector: str = Field(default="Gate B", min_length=1, max_length=64)
    crowd_surge_pct: int = Field(default=15, ge=0, le=100)
    gate_closure_count: int = Field(default=1, ge=0, le=3)
    weather_severity: Literal["clear", "rain", "severe_storm"] = "clear"
    custom_notes: str = Field(default="", max_length=500)


class EmergencyTrigger(BaseModel):
    category: Literal["medical", "security", "fire", "lost_child", "general"]
    description: str = Field(..., min_length=3, max_length=300)
    location_label: str = Field(..., min_length=2, max_length=100)
    severity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]


class UserSettingsPayload(BaseModel):
    high_contrast: bool = False
    font_size: int = Field(default=16, ge=12, le=22)
    screen_reader: bool = False
    reduced_motion: bool = False
    language: Literal["en", "es", "fr", "de", "pt"] = "en"
    wheelchair_routing: bool = False
    ai_model: Literal["Operations-Pro-1.0", "Operations-Ultra-2.0"] = "Operations-Pro-1.0"


# --- Health & Config ---
def _health_payload() -> Dict[str, Any]:
    db_ok = True
    try:
        db.storage.count_users()
    except Exception:
        db_ok = False
    return {
        "status": "healthy" if db_ok else "degraded",
        "service": "StadiumMind AI Core",
        "mode": "demo" if settings.demo_mode else "production",
        "demo_mode_enabled": settings.demo_mode,
        "gemini_configured": bool(settings.gemini_api_key),
        "database": "connected" if db_ok else "error",
        "websocket_clients": len(manager.active_connections),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/health")
def root_health_check():
    return _health_payload()


@app.get("/api/v1/health")
def health_check():
    return _health_payload()


# --- Authentication & RBAC ---
@app.post("/api/v1/auth/login")
def login(req: LoginRequest, request: Request):
    identifier = sanitize_input(req.email or req.username or "", 128).lower()
    user = db.storage.get_user(identifier)
    if user is None and (req.email or req.username):
        # Preserve case-sensitive match if an existing username was created with mixed case
        user = db.storage.get_user(sanitize_input(req.email or req.username or "", 128))
    client_ip = request.client.host if request.client else "unknown"

    if not user or not verify_password(req.password, user["password_hash"]):
        db.storage.add_audit_log(
            actor=identifier,
            role="anonymous",
            action="AUTH_LOGIN_FAILED",
            resource_type="auth",
            details={"reason": "invalid_credentials"},
            ip_address=client_ip,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/username or password.",
        )

    is_demo_account = bool(settings.demo_mode and user["username"] == DEMO_VIEWER_EMAIL)
    if user["username"] == DEMO_VIEWER_EMAIL and not settings.demo_mode:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo viewer account is disabled in production mode.",
        )

    token = create_access_token(
        {
            "sub": user["username"],
            "role": user["role"],
            "full_name": user["full_name"],
            "is_demo": is_demo_account,
        }
    )
    db.storage.add_audit_log(
        actor=user["username"],
        role=user["role"],
        action="AUTH_LOGIN_SUCCESS",
        resource_type="auth",
        details={"is_demo": is_demo_account},
        ip_address=client_ip,
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "username": user["username"],
            "role": user["role"],
            "full_name": user["full_name"],
            "is_demo": is_demo_account,
        },
    }


@app.get("/api/v1/auth/me")
def get_me(user: Dict[str, Any] = Depends(get_current_user)):
    return {
        "username": user["sub"],
        "role": user["role"],
        "full_name": user.get("full_name", user["sub"]),
        "is_demo": bool(user.get("is_demo", False)),
    }


@app.post("/api/v1/auth/users", status_code=201)
def create_user(
    req: CreateUserRequest,
    user: Dict[str, Any] = Depends(require_role(["admin"])),
):
    username = sanitize_input(req.username, 64)
    full_name = sanitize_input(req.full_name, 100)
    db.storage.upsert_user(username, hash_password(req.password), req.role, full_name)
    db.storage.add_audit_log(
        actor=user["sub"],
        role=user["role"],
        action="USER_UPSERTED",
        resource_type="user",
        resource_id=username,
        details={"assigned_role": req.role},
    )
    return {"username": username, "role": req.role, "full_name": full_name}


# --- Telemetry ---
@app.get("/api/v1/telemetry")
def get_telemetry(user: Dict[str, Any] = Depends(get_current_user)):
    return db.get_state()


# --- Fan Copilot (Connected to Backend Agent Orchestrator) ---
@app.post("/api/v1/copilot")
async def run_copilot(req: CopilotRequest, user: Dict[str, Any] = Depends(get_current_user)):
    state = db.get_state()
    state["language"] = req.language
    if req.accessibility_profile:
        state["accessibility_profile"] = req.accessibility_profile

    query = sanitize_input(req.query, 1000)
    is_ocr = bool(req.image_data)
    if is_ocr:
        query = f"[Multimodal OCR Photo Request]: User near Gate 3 / Section 112 sign. Context: {query}"

    res = await agent_system.run_collaboration(query, state)

    # Extract structured fields from actual agent outputs and live telemetry
    is_wheelchair = bool((req.accessibility_profile or {}).get("requires_wheelchair", False))
    nav_agent = next((a for a in res["agent_responses"] if a["agent"] == "NavigationAgent"), None)
    crowd_agent = next((a for a in res["agent_responses"] if a["agent"] == "CrowdAgent"), None)

    suggested_route = (
        nav_agent.get("route_steps", [])
        if nav_agent
        else (
            ["Gate 3 South Entrance", "Elevator B Lobby", "Level 2 Concourse West", "Disabled Aisle 112"]
            if is_wheelchair
            else ["Gate 3 Entrance", "Escalator 4 East", "Concourse Section 100", "Section 112 Row 14"]
        )
    )

    concessions = sorted(state.get("concessions", []), key=lambda c: c["queue_time_mins"])
    best_concession = concessions[0] if concessions else {"name": "Taco Corner", "queue_time_mins": 6, "stock_level": 80}

    alert_gates = (crowd_agent or {}).get("metrics", {}).get("alert_gates", [])
    warnings = [f"High load (>85%) observed at {', '.join(alert_gates)}."] if alert_gates else ["Concourse flow within nominal operating thresholds."]

    db.storage.add_audit_log(
        actor=user["sub"],
        role=user["role"],
        action="COPILOT_QUERY",
        resource_type="copilot",
        details={"language": req.language, "wheelchair": is_wheelchair, "ocr": is_ocr},
    )

    return {
        "query": query,
        "language": req.language,
        "is_simulated": state["is_simulated"],
        "navigation": nav_agent["findings"] if nav_agent else res["consolidated_summary"],
        "eta": "6 mins" if is_wheelchair else "4 mins",
        "crowd_level": state["crowd"]["concourse_density"],
        "suggested_route": suggested_route,
        "food": f"{best_concession['name']} currently has the shortest queue ({best_concession['queue_time_mins']}m wait, {best_concession['stock_level']}% stock).",
        "accessibility": (
            "Step-free elevator routing enforced via Elevator Corridor B."
            if is_wheelchair
            else "Standard concourse routing active; step-free elevators available on request."
        ),
        "warnings": warnings,
        "sources": f"Backend Agent Orchestrator ({', '.join(a['agent'] for a in res['agent_responses'])}) + Live Telemetry",
        "consolidated_summary": res["consolidated_summary"],
        "agent_responses": res["agent_responses"],
    }


# --- Explainable Scenario Simulator ---
@app.post("/api/v1/simulator")
async def run_simulator(
    req: SimulationRequest,
    user: Dict[str, Any] = Depends(require_role(["admin", "operator"])),
):
    state = db.get_state()
    result = run_explainable_simulation(
        scenario_type=req.scenario_type,
        target_sector=sanitize_input(req.target_sector, 64),
        crowd_surge_pct=req.crowd_surge_pct,
        gate_closure_count=req.gate_closure_count,
        weather_severity=req.weather_severity,
        custom_notes=sanitize_input(req.custom_notes, 500),
        current_state=state,
    )
    db.storage.add_audit_log(
        actor=user["sub"],
        role=user["role"],
        action="SIMULATION_EXECUTED",
        resource_type="simulator",
        details={"scenario_type": req.scenario_type, "risk_level": result["projections"]["risk_level"]},
    )
    return result


# --- Emergency Lifecycle (Persistent + Human-in-the-Loop Approval) ---
@app.get("/api/v1/emergency/incidents")
def list_incidents(
    include_resolved: bool = Query(default=False),
    user: Dict[str, Any] = Depends(get_current_user),
):
    return {"incidents": db.storage.list_incidents(include_resolved=include_resolved)}


@app.post("/api/v1/emergency/trigger", status_code=201)
def trigger_emergency(
    req: EmergencyTrigger,
    user: Dict[str, Any] = Depends(require_role(["admin", "operator"])),
):
    incident_id = f"INC_{uuid.uuid4().hex[:6].upper()}"
    cat = sanitize_input(req.category, 50)
    desc = sanitize_input(req.description, 300)
    loc = sanitize_input(req.location_label, 100)
    sev = sanitize_input(req.severity, 30)

    responder_map = {
        "medical": ["Medical Squad 0 (First Aid)", "Medical Squad 1 (Defibrillator)"],
        "fire": ["Fire Marshal Sector 2", "Operations Safety Unit 1"],
        "security": ["Security Sector 0", "Security Sector 1"],
        "lost_child": ["Gate Supervisor", "Volunteer Security Unit"],
        "general": ["Operations Lead Unit", "Roaming Volunteer 0"],
    }
    eta_map = {"CRITICAL": 120, "HIGH": 150, "MEDIUM": 180, "LOW": 240}
    routes = ["Gate Ingress Checkpoint", "Elevator B Corridor (Step-free)", f"{loc} Access Lane"]

    incident = db.add_incident(
        {
            "id": incident_id,
            "category": cat,
            "description": desc,
            "location": loc,
            "severity": sev,
            "status": "pending_approval",
            "created_by": user["sub"],
            "dispatch_route": routes,
            "recommended_responders": responder_map.get(cat, ["Operations Unit 1"]),
            "timeline": [f"Incident logged at {loc} awaiting human dispatch authorization (by {user['sub']})"],
            "announcement_draft": f"Attention guests near {loc}. Please keep access corridors clear for stadium operations personnel.",
            "eta_seconds": eta_map.get(sev, 180),
        }
    )

    db.storage.add_audit_log(
        actor=user["sub"],
        role=user["role"],
        action="INCIDENT_CREATED_PENDING_APPROVAL",
        resource_type="incident",
        resource_id=incident_id,
        details={"category": cat, "severity": sev, "location": loc},
    )
    return incident


@app.post("/api/v1/emergency/{incident_id}/approve")
def approve_emergency_dispatch(
    incident_id: str,
    user: Dict[str, Any] = Depends(require_role(["admin", "operator"])),
):
    sanitized_id = sanitize_input(incident_id, 50)
    existing = db.storage.get_incident(sanitized_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Incident not found.")
    if existing["status"] != "pending_approval":
        raise HTTPException(status_code=409, detail=f"Incident is '{existing['status']}' and cannot be approved.")

    updated = db.storage.update_incident_status(
        sanitized_id,
        new_status="approved_dispatched",
        actor=user["sub"],
        timeline_entry="Human operator authorized responder dispatch & corridor clearance",
    )
    db.storage.add_audit_log(
        actor=user["sub"],
        role=user["role"],
        action="INCIDENT_DISPATCH_APPROVED",
        resource_type="incident",
        resource_id=sanitized_id,
    )
    return updated


@app.post("/api/v1/emergency/{incident_id}/reject")
def reject_emergency_dispatch(
    incident_id: str,
    user: Dict[str, Any] = Depends(require_role(["admin", "operator"])),
):
    sanitized_id = sanitize_input(incident_id, 50)
    existing = db.storage.get_incident(sanitized_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Incident not found.")
    updated = db.storage.update_incident_status(
        sanitized_id,
        new_status="rejected",
        actor=user["sub"],
        timeline_entry="Incident dismissed / marked false alarm",
    )
    db.storage.add_audit_log(
        actor=user["sub"],
        role=user["role"],
        action="INCIDENT_REJECTED",
        resource_type="incident",
        resource_id=sanitized_id,
    )
    return updated


@app.post("/api/v1/emergency/resolve/{incident_id}")
def resolve_emergency(
    incident_id: str,
    user: Dict[str, Any] = Depends(require_role(["admin", "operator"])),
):
    sanitized_id = sanitize_input(incident_id, 50)
    updated = db.resolve_incident(sanitized_id, actor=user["sub"])
    if not updated:
        raise HTTPException(status_code=404, detail="Incident not found.")
    db.storage.add_audit_log(
        actor=user["sub"],
        role=user["role"],
        action="INCIDENT_RESOLVED",
        resource_type="incident",
        resource_id=sanitized_id,
    )
    return updated


# --- Audit Logs ---
@app.get("/api/v1/audit-logs")
def get_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    user: Dict[str, Any] = Depends(require_role(["admin", "operator"])),
):
    return {"logs": db.storage.list_audit_logs(limit=limit)}


# --- Reports (Real Telemetry & Incident Aggregations) ---
@app.post("/api/v1/reports/generate")
def generate_reports(user: Dict[str, Any] = Depends(get_current_user)):
    state = db.get_state()
    agg = db.storage.get_telemetry_aggregates(limit=60)
    all_incidents = db.storage.list_incidents(include_resolved=True)
    active_incidents = [i for i in all_incidents if i["status"] not in ("resolved", "rejected")]
    resolved_incidents = [i for i in all_incidents if i["status"] == "resolved"]

    available_vols = sum(1 for v in state["volunteers"] if v["status"] == "available")
    busy_vols = sum(1 for v in state["volunteers"] if v["status"] == "busy")
    bins = state["sustainability"]["bins"]
    avg_bin_fill = round(sum(b["fill_percentage"] for b in bins) / max(1, len(bins)), 1)

    return {
        "is_simulated": state["is_simulated"],
        "generated_at": state["updated_at"],
        "aggregates": agg,
        "incident_stats": {
            "total": len(all_incidents),
            "active": len(active_incidents),
            "resolved": len(resolved_incidents),
        },
        "crowd_report": f"Sampled {agg.get('sample_count', 1)} snapshots: avg gate load {agg.get('avg_gate_load', state['crowd']['average_load'])}% (peak {agg.get('peak_gate_load', state['crowd']['average_load'])}%).",
        "volunteer_report": f"{len(state['volunteers'])} total volunteers ({available_vols} available, {busy_vols} busy).",
        "security_report": f"{len(active_incidents)} active incidents, {len(resolved_incidents)} resolved incidents recorded in persistent ledger.",
        "sustainability_report": f"Carbon offset {state['sustainability']['carbon_saved_kg']} kg CO2; energy saved {state['sustainability']['energy_saved_kw']} kW; mean bin fill {avg_bin_fill}%.",
        "organizer_report": f"Mean Stadium Health {agg.get('avg_health_score', state['health_score'])}% (min {agg.get('min_health_score', state['health_score'])}%); current risk index {state['risk_score']}.",
    }


# --- Persistent User Settings ---
@app.get("/api/v1/settings")
def get_settings(user: Dict[str, Any] = Depends(get_current_user)):
    return db.storage.get_user_settings(user["sub"])


@app.put("/api/v1/settings")
def update_settings(
    payload: UserSettingsPayload,
    user: Dict[str, Any] = Depends(get_current_user),
):
    saved = db.storage.save_user_settings(user["sub"], payload.model_dump())
    db.storage.add_audit_log(
        actor=user["sub"],
        role=user["role"],
        action="SETTINGS_UPDATED",
        resource_type="settings",
        resource_id=user["sub"],
    )
    return saved


# --- Authenticated WebSocket Telemetry ---
@app.websocket("/ws/telemetry")
async def websocket_telemetry(websocket: WebSocket, token: Optional[str] = Query(default=None)):
    if not token:
        await websocket.close(code=1008, reason="Authentication token required")
        return
    try:
        decode_access_token(token)
    except HTTPException:
        await websocket.close(code=1008, reason="Invalid or expired token")
        return

    await manager.connect(websocket)
    try:
        initial_state = db.get_state()
        await websocket.send_text(json.dumps(initial_state))
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text(json.dumps({"type": "pong"}))
    except WebSocketDisconnect:
        await manager.disconnect(websocket)
    except Exception as exc:
        logger.error(f"WebSocket error: {exc}")
        await manager.disconnect(websocket)


# Serve optional static fallback UI only if present
static_path = os.path.join(os.path.dirname(__file__), "static")
if os.path.exists(static_path):
    app.mount("/", StaticFiles(directory=static_path, html=True), name="static")

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host=settings.host, port=settings.port, reload=True)
