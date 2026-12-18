"""Leaderboard routes (Global, Weekly, Monthly) backed by real SQLite XP & achievements."""

from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query

from app.core.deps import get_db, get_optional_user

router = APIRouter(prefix="/api/leaderboard", tags=["Leaderboard"])


@router.get("")
def get_leaderboard(
    period: Literal["global", "weekly", "monthly"] = Query(default="global"),
    user: dict[str, Any] | None = Depends(get_optional_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    if period == "weekly":
        time_filter = "AND xt.created_at >= datetime('now', '-7 days')"
    elif period == "monthly":
        time_filter = "AND xt.created_at >= datetime('now', '-30 days')"
    else:
        time_filter = ""

    if period == "global":
        rows = conn.execute(
            """
            SELECT u.id AS user_id, u.username, up.display_name, up.level, up.xp AS score_xp,
                   up.rank_title,
                   (SELECT COUNT(*) FROM user_achievements ua WHERE ua.user_id = u.id) AS achievements_count,
                   rs.slug AS skin_slug, rs.primary_color, rs.secondary_color, rs.accent_color, rs.visor_style, rs.chassis_shape,
                   e.glow_color, e.accessory_visor, e.accessory_crest
            FROM users u
            JOIN user_profiles up ON up.user_id = u.id
            JOIN user_settings us ON us.user_id = u.id
            LEFT JOIN user_equipped_items e ON e.user_id = u.id
            LEFT JOIN robot_skins rs ON rs.id = e.skin_id
            WHERE u.is_blocked = 0 AND us.show_in_leaderboard = 1 AND u.role = 'player'
            ORDER BY up.xp DESC, up.level DESC, u.id ASC
            LIMIT 100
            """
        ).fetchall()
    else:
        rows = conn.execute(
            f"""
            SELECT u.id AS user_id, u.username, up.display_name, up.level,
                   COALESCE(SUM(xt.amount), 0) AS score_xp,
                   up.rank_title,
                   (SELECT COUNT(*) FROM user_achievements ua WHERE ua.user_id = u.id) AS achievements_count,
                   rs.slug AS skin_slug, rs.primary_color, rs.secondary_color, rs.accent_color, rs.visor_style, rs.chassis_shape,
                   e.glow_color, e.accessory_visor, e.accessory_crest
            FROM users u
            JOIN user_profiles up ON up.user_id = u.id
            JOIN user_settings us ON us.user_id = u.id
            LEFT JOIN xp_transactions xt ON xt.user_id = u.id {time_filter}
            LEFT JOIN user_equipped_items e ON e.user_id = u.id
            LEFT JOIN robot_skins rs ON rs.id = e.skin_id
            WHERE u.is_blocked = 0 AND us.show_in_leaderboard = 1 AND u.role = 'player'
            GROUP BY u.id
            ORDER BY score_xp DESC, up.xp DESC, u.id ASC
            LIMIT 100
            """
        ).fetchall()

    entries = []
    for idx, r in enumerate(rows, start=1):
        d = dict(r)
        d["position"] = idx
        d["is_me"] = user is not None and user["id"] == r["user_id"]
        entries.append(d)

    return {"period": period, "entries": entries}
