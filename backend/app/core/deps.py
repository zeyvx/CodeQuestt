"""FastAPI authentication and authorization dependencies."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from typing import Any, Generator

from fastapi import Depends, HTTPException, Request, status

from app.config import SESSION_COOKIE_NAME
from app.core.security import hash_token
from app.database import get_connection


def get_db() -> Generator[sqlite3.Connection, None, None]:
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def get_optional_user(
    request: Request,
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any] | None:
    raw_token = request.cookies.get(SESSION_COOKIE_NAME)
    if not raw_token:
        auth_header = request.headers.get("authorization", "")
        if auth_header.lower().startswith("bearer "):
            raw_token = auth_header[7:].strip()
    if not raw_token:
        return None

    token_hash = hash_token(raw_token)
    row = conn.execute(
        """
        SELECT u.id, u.username, u.email, u.role, u.is_blocked, u.created_at,
               s.id AS session_id, s.expires_at
        FROM user_sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ?
        """,
        (token_hash,),
    ).fetchone()
    if not row:
        return None

    expires_dt = datetime.strptime(row["expires_at"], "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
    if expires_dt < datetime.now(timezone.utc):
        conn.execute("DELETE FROM user_sessions WHERE id = ?", (row["session_id"],))
        return None

    if row["is_blocked"]:
        return None

    conn.execute(
        "UPDATE user_sessions SET last_seen_at = datetime('now') WHERE id = ?",
        (row["session_id"],),
    )
    return dict(row)


def require_user(user: dict[str, Any] | None = Depends(get_optional_user)) -> dict[str, Any]:
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Требуется авторизация",
        )
    return user


def require_admin(user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    if user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Требуются права администратора",
        )
    return user
