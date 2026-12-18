"""Achievements Gallery routes."""

from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends

from app.core.deps import get_db, get_optional_user, require_user

router = APIRouter(prefix="/api/achievements", tags=["Achievements"])


@router.get("")
def list_achievements(
    user: dict[str, Any] | None = Depends(get_optional_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    rows = conn.execute("SELECT * FROM achievements ORDER BY id ASC").fetchall()
    unlocked_map: dict[int, str] = {}
    if user:
        for ua in conn.execute(
            "SELECT achievement_id, unlocked_at FROM user_achievements WHERE user_id = ?",
            (user["id"],),
        ).fetchall():
            unlocked_map[ua["achievement_id"]] = ua["unlocked_at"]

    out = []
    for a in rows:
        out.append({
            **dict(a),
            "unlocked": a["id"] in unlocked_map,
            "unlocked_at": unlocked_map.get(a["id"]),
        })
    return {
        "achievements": out,
        "total": len(out),
        "unlocked_count": len(unlocked_map),
    }


@router.get("/user")
def user_achievements(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    rows = conn.execute(
        """
        SELECT a.*, ua.unlocked_at
        FROM user_achievements ua
        JOIN achievements a ON a.id = ua.achievement_id
        WHERE ua.user_id = ?
        ORDER BY ua.unlocked_at DESC
        """,
        (user["id"],),
    ).fetchall()
    return {"achievements": [dict(r) for r in rows]}
