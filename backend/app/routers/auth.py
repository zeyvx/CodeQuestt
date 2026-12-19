"""Authentication and session routes."""

from __future__ import annotations

import hmac
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from app.config import ADMIN_BOOTSTRAP_TOKEN, SESSION_COOKIE_NAME
from app.core.deps import get_db, get_optional_user, require_user
from app.core.security import (
    clear_session_cookie,
    generate_session_token,
    hash_password,
    hash_token,
    rate_limiter,
    session_expiry_iso,
    set_session_cookie,
    verify_password,
)
from app.schemas.api import AdminBootstrapRequest, LoginRequest, RegisterRequest
from app.services.progression import level_progress_summary
from app.services.seed_service import init_user_state

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _issue_session(
    conn: sqlite3.Connection,
    request: Request,
    response: Response,
    user_id: int,
) -> None:
    raw_token, token_hash = generate_session_token()
    ua = (request.headers.get("user-agent") or "")[:200]
    conn.execute(
        "INSERT INTO user_sessions (user_id, token_hash, expires_at, user_agent) VALUES (?, ?, ?, ?)",
        (user_id, token_hash, session_expiry_iso(), ua),
    )
    set_session_cookie(request, response, raw_token)


def build_me_payload(conn: sqlite3.Connection, user: dict[str, Any]) -> dict[str, Any]:
    profile = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
    settings = conn.execute("SELECT * FROM user_settings WHERE user_id = ?", (user["id"],)).fetchone()
    equipped = conn.execute(
        """
        SELECT e.*, s.slug AS skin_slug, s.name AS skin_name, s.rarity AS skin_rarity,
               s.primary_color, s.secondary_color, s.accent_color, s.visor_style, s.chassis_shape
        FROM user_equipped_items e
        JOIN robot_skins s ON s.id = e.skin_id
        WHERE e.user_id = ?
        """,
        (user["id"],),
    ).fetchone()
    unread_notifs = conn.execute(
        "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0",
        (user["id"],),
    ).fetchone()[0]

    prog_summary = level_progress_summary(profile["xp"], profile["level"]) if profile else {}
    return {
        "id": user["id"],
        "username": user["username"],
        "email": user["email"],
        "role": user["role"],
        "created_at": user["created_at"],
        "profile": {
            **dict(profile),
            **prog_summary,
        } if profile else None,
        "settings": dict(settings) if settings else None,
        "equipped_robot": dict(equipped) if equipped else None,
        "unread_notifications": unread_notifs,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    client_ip = request.client.host if request.client else "unknown"
    rate_limiter.check(f"register:{client_ip}", limit=25, window_seconds=60)

    if not payload.accept_terms:
        raise HTTPException(status_code=400, detail="Необходимо принять правила платформы CODEQUEST.")
    if payload.password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Пароли не совпадают.")

    existing = conn.execute("SELECT id FROM users WHERE username = ?", (payload.username,)).fetchone()
    if existing:
        raise HTTPException(status_code=409, detail="Пользователь с таким именем уже существует.")

    if payload.email:
        existing_email = conn.execute("SELECT id FROM users WHERE email = ?", (payload.email,)).fetchone()
        if existing_email:
            raise HTTPException(status_code=409, detail="Этот email уже зарегистрирован.")

    pw_hash = hash_password(payload.password)
    cur = conn.execute(
        "INSERT INTO users (username, email, password_hash, role, last_login_at) VALUES (?, ?, ?, 'player', datetime('now'))",
        (payload.username, payload.email, pw_hash),
    )
    user_id = cur.lastrowid
    init_user_state(conn, user_id, payload.username)
    _issue_session(conn, request, response, user_id)

    user_row = dict(conn.execute("SELECT id, username, email, role, created_at FROM users WHERE id = ?", (user_id,)).fetchone())
    return {"user": build_me_payload(conn, user_row)}


@router.post("/login")
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    client_ip = request.client.host if request.client else "unknown"
    rate_limiter.check(f"login:{client_ip}", limit=30, window_seconds=60)

    user_row = conn.execute(
        "SELECT id, username, email, password_hash, role, is_blocked, created_at FROM users WHERE username = ?",
        (payload.username.strip(),),
    ).fetchone()
    if not user_row or not verify_password(payload.password, user_row["password_hash"]):
        raise HTTPException(status_code=401, detail="Неверное имя пользователя или пароль.")
    if user_row["is_blocked"]:
        raise HTTPException(status_code=403, detail="Аккаунт заблокирован администратором.")

    conn.execute("UPDATE users SET last_login_at = datetime('now') WHERE id = ?", (user_row["id"],))
    _issue_session(conn, request, response, user_row["id"])
    return {"user": build_me_payload(conn, dict(user_row))}


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, bool]:
    tokens: list[str] = []
    cookie_token = request.cookies.get(SESSION_COOKIE_NAME)
    if cookie_token:
        tokens.append(cookie_token)
    auth_header = request.headers.get("authorization") or ""
    if auth_header.lower().startswith("bearer "):
        bearer_token = auth_header[7:].strip()
        if bearer_token and bearer_token not in tokens:
            tokens.append(bearer_token)
    for raw_token in tokens:
        conn.execute("DELETE FROM user_sessions WHERE token_hash = ?", (hash_token(raw_token),))
    clear_session_cookie(request, response)
    return {"ok": True}


@router.get("/me")
def me(
    user: dict[str, Any] | None = Depends(get_optional_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    if not user:
        return {"authenticated": False, "user": None}
    return {"authenticated": True, "user": build_me_payload(conn, user)}


@router.get("/bootstrap-status")
def bootstrap_status(conn: sqlite3.Connection = Depends(get_db)) -> dict[str, bool]:
    admin_count = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'admin'").fetchone()[0]
    return {"admin_exists": admin_count > 0, "requires_token": bool(ADMIN_BOOTSTRAP_TOKEN)}


@router.post("/bootstrap-admin", status_code=status.HTTP_201_CREATED)
def bootstrap_admin(
    payload: AdminBootstrapRequest,
    request: Request,
    response: Response,
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    client_ip = request.client.host if request.client else "unknown"
    rate_limiter.check(f"bootstrap-admin:{client_ip}", limit=10, window_seconds=300)

    admin_count = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'admin'").fetchone()[0]
    if admin_count > 0:
        raise HTTPException(status_code=403, detail="Администратор уже инициализирован.")
    if ADMIN_BOOTSTRAP_TOKEN:
        provided = payload.bootstrap_token or ""
        if not hmac.compare_digest(provided, ADMIN_BOOTSTRAP_TOKEN):
            raise HTTPException(status_code=403, detail="Неверный токен инициализации администратора.")

    existing = conn.execute("SELECT id FROM users WHERE username = ?", (payload.username,)).fetchone()
    if existing:
        conn.execute(
            "UPDATE users SET role = 'admin', password_hash = ? WHERE id = ?",
            (hash_password(payload.password), existing["id"]),
        )
        user_id = existing["id"]
    else:
        cur = conn.execute(
            "INSERT INTO users (username, password_hash, role, last_login_at) VALUES (?, ?, 'admin', datetime('now'))",
            (payload.username, hash_password(payload.password)),
        )
        user_id = cur.lastrowid
        init_user_state(conn, user_id, payload.username)

    _issue_session(conn, request, response, user_id)
    user_row = dict(conn.execute("SELECT id, username, email, role, created_at FROM users WHERE id = ?", (user_id,)).fetchone())
    return {"user": build_me_payload(conn, user_row)}
