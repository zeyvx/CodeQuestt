"""User profile and public profile routes."""

from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.core.deps import get_db, get_optional_user, require_user
from app.routers.auth import build_me_payload
from app.schemas.api import ProfileUpdateRequest
from app.services.progression import level_progress_summary

router = APIRouter(prefix="/api/profile", tags=["Profile"])


def _compute_stats(conn: sqlite3.Connection, user_id: int) -> dict[str, Any]:
    profile = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user_id,)).fetchone()
    missions_done = conn.execute(
        "SELECT COUNT(*) FROM user_level_progress WHERE user_id = ? AND status = 'completed'",
        (user_id,),
    ).fetchone()[0]
    total_missions = conn.execute("SELECT COUNT(*) FROM levels WHERE is_published = 1").fetchone()[0]
    worlds_unlocked = conn.execute(
        "SELECT COUNT(*) FROM user_world_progress WHERE user_id = ? AND is_unlocked = 1",
        (user_id,),
    ).fetchone()[0]
    worlds_completed = conn.execute(
        "SELECT COUNT(*) FROM user_world_progress WHERE user_id = ? AND boss_defeated = 1",
        (user_id,),
    ).fetchone()[0]
    total_stars = conn.execute(
        "SELECT COALESCE(SUM(stars), 0) FROM user_level_progress WHERE user_id = ?",
        (user_id,),
    ).fetchone()[0]
    achievements_count = conn.execute(
        "SELECT COUNT(*) FROM user_achievements WHERE user_id = ?",
        (user_id,),
    ).fetchone()[0]
    skins_owned = conn.execute(
        "SELECT COUNT(*) FROM user_inventory WHERE user_id = ?",
        (user_id,),
    ).fetchone()[0]
    return {
        "missions_completed": missions_done,
        "total_missions": total_missions,
        "worlds_unlocked": worlds_unlocked,
        "worlds_completed": worlds_completed,
        "total_stars": total_stars,
        "achievements_count": achievements_count,
        "skins_owned": skins_owned,
        "perfect_runs": profile["perfect_runs"] if profile else 0,
        "study_seconds": profile["study_seconds"] if profile else 0,
        "streak_days": profile["streak_days"] if profile else 0,
        "total_attempts": profile["total_attempts"] if profile else 0,
    }


@router.get("")
def get_my_profile(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    return {
        "user": build_me_payload(conn, user),
        "stats": _compute_stats(conn, user["id"]),
    }


@router.patch("")
def update_my_profile(
    payload: ProfileUpdateRequest,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    fields = []
    values: list[Any] = []
    if payload.display_name is not None:
        fields.append("display_name = ?")
        values.append(payload.display_name.strip())
    if payload.bio is not None:
        fields.append("bio = ?")
        values.append(payload.bio.strip())
    if payload.onboarding_completed is not None:
        fields.append("onboarding_completed = ?")
        values.append(1 if payload.onboarding_completed else 0)

    if fields:
        fields.append("updated_at = datetime('now')")
        values.append(user["id"])
        conn.execute(f"UPDATE user_profiles SET {', '.join(fields)} WHERE user_id = ?", tuple(values))

    return {"user": build_me_payload(conn, user)}


@router.get("/stats")
def get_my_stats(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    return _compute_stats(conn, user["id"])


@router.get("/{username}")
def get_public_profile(
    username: str,
    viewer: dict[str, Any] | None = Depends(get_optional_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    target = conn.execute(
        "SELECT id, username, role, created_at FROM users WHERE username = ? AND is_blocked = 0",
        (username,),
    ).fetchone()
    if not target:
        raise HTTPException(status_code=404, detail="Игрок не найден.")

    settings = conn.execute("SELECT public_profile FROM user_settings WHERE user_id = ?", (target["id"],)).fetchone()
    is_owner = viewer is not None and viewer["id"] == target["id"]
    if settings and not settings["public_profile"] and not is_owner:
        raise HTTPException(status_code=403, detail="Этот профиль скрыт настройками приватности.")

    profile = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (target["id"],)).fetchone()
    equipped = conn.execute(
        """
        SELECT e.glow_color, e.accessory_visor, e.accessory_crest, e.trail_effect,
               s.slug AS skin_slug, s.name AS skin_name, s.rarity AS skin_rarity,
               s.primary_color, s.secondary_color, s.accent_color, s.visor_style, s.chassis_shape
        FROM user_equipped_items e
        JOIN robot_skins s ON s.id = e.skin_id
        WHERE e.user_id = ?
        """,
        (target["id"],),
    ).fetchone()
    achievements = [
        dict(r)
        for r in conn.execute(
            """
            SELECT a.slug, a.title_ru, a.title_en, a.icon_name, a.rarity, ua.unlocked_at
            FROM user_achievements ua
            JOIN achievements a ON a.id = ua.achievement_id
            WHERE ua.user_id = ?
            ORDER BY ua.unlocked_at DESC
            """,
            (target["id"],),
        ).fetchall()
    ]
    prog = level_progress_summary(profile["xp"], profile["level"])

    return {
        "username": target["username"],
        "display_name": profile["display_name"],
        "bio": profile["bio"],
        "created_at": target["created_at"],
        "level": profile["level"],
        "xp": profile["xp"],
        "rank": prog["rank"],
        "progress_percent": prog["progress_percent"],
        "robot": dict(equipped) if equipped else None,
        "stats": _compute_stats(conn, target["id"]),
        "achievements": achievements,
    }
