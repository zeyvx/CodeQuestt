"""CODEQUEST FastAPI Application Entrypoint."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import FRONTEND_DIR
from app.core.security import verify_csrf
from app.database import db_session, init_schema
from app.routers import (
    achievements,
    admin,
    auth,
    inventory,
    leaderboard,
    levels,
    notifications,
    profile,
    progress,
    quests,
    settings,
    shop,
    worlds,
)
from app.services.seed_service import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    with db_session() as conn:
        init_schema(conn)
        seed_database(conn)
    yield


app = FastAPI(
    title="CODEQUEST API",
    description="Educational programming game platform backend (FastAPI + SQLite + QuestScript Sandbox)",
    version="1.0.0",
    lifespan=lifespan,
)


@app.middleware("http")
async def csrf_and_security_headers(request: Request, call_next):
    if request.url.path.startswith("/api/"):
        try:
            verify_csrf(request)
        except HTTPException as exc:
            return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    path = request.url.path
    if (
        path.startswith("/assets/js/")
        or path.startswith("/assets/css/")
        or path in ("/service-worker.js", "/manifest.json", "/")
    ):
        response.headers["Cache-Control"] = "no-cache, must-revalidate"
    return response


@app.get("/api/health", tags=["Health"])
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "codequest"}


app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(worlds.router)
app.include_router(levels.router)
app.include_router(progress.router)
app.include_router(shop.router)
app.include_router(inventory.router)
app.include_router(quests.router)
app.include_router(achievements.router)
app.include_router(leaderboard.router)
app.include_router(notifications.router)
app.include_router(settings.router)
app.include_router(admin.router)


if (FRONTEND_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIR / "assets")), name="assets")


@app.get("/manifest.json", include_in_schema=False)
def serve_manifest():
    return FileResponse(str(FRONTEND_DIR / "manifest.json"), media_type="application/manifest+json")


@app.get("/service-worker.js", include_in_schema=False)
def serve_sw():
    return FileResponse(str(FRONTEND_DIR / "service-worker.js"), media_type="application/javascript")


@app.get("/offline.html", include_in_schema=False)
def serve_offline():
    return FileResponse(str(FRONTEND_DIR / "offline.html"), media_type="text/html")


@app.get("/{full_path:path}", include_in_schema=False)
def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found")
    candidate = (FRONTEND_DIR / full_path).resolve()
    if full_path and str(candidate).startswith(str(FRONTEND_DIR.resolve())) and candidate.is_file():
        return FileResponse(str(candidate))
    return FileResponse(str(FRONTEND_DIR / "index.html"), media_type="text/html")
