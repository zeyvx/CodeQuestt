"""Progress, Continue Journey, Skill Chart, and Activity History routes."""

from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends

from app.core.deps import get_db, require_user
from app.services.progression import level_progress_summary, sync_world_unlocks

router = APIRouter(prefix="/api/progress", tags=["Progress"])

CONCEPT_MAP = {
    "Syntax": ["sequence"],
    "Variables": ["variables"],
    "Conditions": ["conditions"],
    "Loops": ["loops"],
    "Functions": ["functions"],
    "Data Structures": ["lists", "dicts"],
    "Algorithms": ["debugging", "algorithms", "nexus"],
}


@router.get("")
def get_overview_progress(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    sync_world_unlocks(conn, user["id"])
    profile = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
    prog_summary = level_progress_summary(profile["xp"], profile["level"])

    missions_done = conn.execute(
        "SELECT COUNT(*) FROM user_level_progress WHERE user_id = ? AND status = 'completed'",
        (user["id"],),
    ).fetchone()[0]
    total_missions = conn.execute("SELECT COUNT(*) FROM levels WHERE is_published = 1").fetchone()[0]
    worlds_unlocked = conn.execute(
        "SELECT COUNT(*) FROM user_world_progress WHERE user_id = ? AND is_unlocked = 1",
        (user["id"],),
    ).fetchone()[0]
    achievements_count = conn.execute(
        "SELECT COUNT(*) FROM user_achievements WHERE user_id = ?",
        (user["id"],),
    ).fetchone()[0]
    achievements_total = conn.execute(
        "SELECT COUNT(*) FROM achievements",
    ).fetchone()[0]

    # Continue Journey: highest unlocked incomplete level, or latest unlocked level
    cont = conn.execute(
        """
        SELECT l.id AS level_id, l.title_ru, l.title_en, l.title_uz, l.order_index, l.goal_ru,
               w.id AS world_id, w.title_ru AS world_title_ru, w.title_en AS world_title_en, w.title_uz AS world_title_uz, w.order_index AS world_order
        FROM user_level_progress ulp
        JOIN levels l ON l.id = ulp.level_id
        JOIN worlds w ON w.id = l.world_id
        WHERE ulp.user_id = ? AND ulp.status = 'unlocked' AND l.is_published = 1
        ORDER BY w.order_index ASC, l.order_index ASC
        LIMIT 1
        """,
        (user["id"],),
    ).fetchone()

    if not cont:
        cont = conn.execute(
            """
            SELECT l.id AS level_id, l.title_ru, l.title_en, l.title_uz, l.order_index, l.goal_ru,
                   w.id AS world_id, w.title_ru AS world_title_ru, w.title_en AS world_title_en, w.title_uz AS world_title_uz, w.order_index AS world_order
            FROM levels l
            JOIN worlds w ON w.id = l.world_id
            WHERE l.is_published = 1
            ORDER BY w.order_index ASC, l.order_index ASC
            LIMIT 1
            """,
        ).fetchone()

    return {
        "summary": {
            **prog_summary,
            "byte_coins": profile["byte_coins"],
            "streak_days": profile["streak_days"],
            "missions_completed": missions_done,
            "total_missions": total_missions,
            "worlds_unlocked": worlds_unlocked,
            "achievements_count": achievements_count,
            "achievements_total": achievements_total,
        },
        "continue_mission": dict(cont) if cont else None,
        "skills": _compute_skill_bars(conn, user["id"]),
    }


def _compute_skill_bars(conn: sqlite3.Connection, user_id: int) -> list[dict[str, Any]]:
    skills = []
    for label, tags in CONCEPT_MAP.items():
        placeholders = ",".join("?" for _ in tags)
        total = conn.execute(
            f"SELECT COUNT(*) FROM levels WHERE is_published = 1 AND concept_tag IN ({placeholders})",
            tuple(tags),
        ).fetchone()[0]
        done = conn.execute(
            f"""
            SELECT COUNT(*) FROM user_level_progress ulp
            JOIN levels l ON l.id = ulp.level_id
            WHERE ulp.user_id = ? AND ulp.status = 'completed' AND l.concept_tag IN ({placeholders})
            """,
            (user_id, *tags),
        ).fetchone()[0]
        pct = round((done / total) * 100) if total > 0 else 0
        skills.append({"name": label, "completed": done, "total": total, "percent": pct})
    return skills


@router.get("/worlds")
def get_worlds_progress(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    rows = conn.execute(
        """
        SELECT w.id, w.order_index, w.title_ru, uwp.is_unlocked, uwp.boss_defeated
        FROM worlds w
        LEFT JOIN user_world_progress uwp ON uwp.world_id = w.id AND uwp.user_id = ?
        WHERE w.is_published = 1
        ORDER BY w.order_index ASC
        """,
        (user["id"],),
    ).fetchall()
    return {"worlds": [dict(r) for r in rows]}


@router.get("/activity")
def get_recent_activity(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    rows = conn.execute(
        "SELECT * FROM activity_log WHERE user_id = ? ORDER BY id DESC LIMIT 25",
        (user["id"],),
    ).fetchall()
    return {"activity": [dict(r) for r in rows]}


@router.get("/skills")
def get_skills(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    return {"skills": _compute_skill_bars(conn, user["id"])}
