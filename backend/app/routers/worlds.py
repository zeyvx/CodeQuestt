"""Worlds, non-linear Sector Mission Graphs, and Embedded Code-Quiz routes."""

from __future__ import annotations

import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.core.deps import get_db, get_optional_user, require_user
from app.schemas.api import QuizSubmitRequest
from app.services.progression import (
    add_activity,
    award_rewards,
    evaluate_achievements,
    sync_world_unlocks,
    touch_daily_streak,
)
from app.services.world_graph import (
    WORLD_EDGES,
    WORLD_ROUTE_EDGES,
    WORLD_TOPOLOGY,
    compute_world_mission_states,
)

router = APIRouter(prefix="/api/worlds", tags=["Worlds"])


@router.get("")
def list_worlds(
    user: dict[str, Any] | None = Depends(get_optional_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    if user:
        sync_world_unlocks(conn, user["id"])

    worlds = conn.execute(
        "SELECT * FROM worlds WHERE is_published = 1 ORDER BY order_index ASC"
    ).fetchall()

    result = []
    for w in worlds:
        total_levels = conn.execute(
            "SELECT COUNT(*) FROM levels WHERE world_id = ? AND is_published = 1",
            (w["id"],),
        ).fetchone()[0]

        quizzes_total = 0
        quizzes_solved = 0
        completed_levels = 0
        stars_earned = 0
        is_unlocked = w["order_index"] == 1
        boss_defeated = False

        if user:
            uwp = conn.execute(
                "SELECT * FROM user_world_progress WHERE user_id = ? AND world_id = ?",
                (user["id"], w["id"]),
            ).fetchone()
            if uwp:
                is_unlocked = bool(uwp["is_unlocked"])
                boss_defeated = bool(uwp["boss_defeated"])
            stats_row = conn.execute(
                """
                SELECT
                    COUNT(CASE WHEN ulp.status = 'completed' THEN 1 END) AS completed_cnt,
                    COALESCE(SUM(ulp.stars), 0) AS stars_sum
                FROM user_level_progress ulp
                JOIN levels l ON l.id = ulp.level_id
                WHERE ulp.user_id = ? AND l.world_id = ?
                """,
                (user["id"], w["id"]),
            ).fetchone()
            completed_levels = stats_row["completed_cnt"]
            stars_earned = stats_row["stars_sum"]

        topo = WORLD_TOPOLOGY.get(w["order_index"], {})
        prereqs = (topo.get("prereqs_all") or []) + (topo.get("prereqs_any") or [])
        if topo.get("prereqs_min_from"):
            prereqs = topo["prereqs_min_from"]["candidates"]

        result.append({
            "id": w["id"],
            "slug": w["slug"],
            "order_index": w["order_index"],
            "title_ru": w["title_ru"],
            "title_en": w["title_en"],
            "title_uz": w["title_uz"],
            "subtitle_ru": w["subtitle_ru"],
            "description_ru": w["description_ru"],
            "description_en": w["description_en"],
            "description_uz": w["description_uz"],
            "topics": json.loads(w["topics_json"]),
            "required_level": w["required_level"],
            "theme_color": w["theme_color"],
            "cover_key": w["cover_key"],
            "total_levels": total_levels,
            "completed_levels": completed_levels,
            "stars_earned": stars_earned,
            "max_stars": total_levels * 3,
            "is_unlocked": is_unlocked,
            "boss_defeated": boss_defeated,
            "quizzes_solved": quizzes_solved,
            "quizzes_total": quizzes_total,
            "x": topo.get("x", 50),
            "y": topo.get("y", 50),
            "wing": topo.get("wing", "core"),
            "wing_label_ru": topo.get("wing_label_ru", "Сектор"),
            "unlock_rule_ru": topo.get("unlock_rule_ru", ""),
            "prereqs": prereqs,
        })
    return {"worlds": result, "edges": WORLD_EDGES, "route_edges": WORLD_ROUTE_EDGES}


@router.get("/{world_id}")
def get_world(
    world_id: int,
    user: dict[str, Any] | None = Depends(get_optional_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    data = list_worlds(user=user, conn=conn)
    for w in data["worlds"]:
        if w["id"] == world_id:
            return {"world": w}
    raise HTTPException(status_code=404, detail="Мир не найден.")


@router.get("/{world_id}/levels")
def get_world_levels(
    world_id: int,
    user: dict[str, Any] | None = Depends(get_optional_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    world = conn.execute("SELECT * FROM worlds WHERE id = ? AND is_published = 1", (world_id,)).fetchone()
    if not world:
        raise HTTPException(status_code=404, detail="Мир не найден.")

    world_unlocked = world["order_index"] == 1
    if user:
        sync_world_unlocks(conn, user["id"])
        uwp = conn.execute(
            "SELECT is_unlocked FROM user_world_progress WHERE user_id = ? AND world_id = ?",
            (user["id"], world_id),
        ).fetchone()
        world_unlocked = bool(uwp and uwp["is_unlocked"])

    levels = conn.execute(
        "SELECT * FROM levels WHERE world_id = ? AND is_published = 1 ORDER BY order_index ASC",
        (world_id,),
    ).fetchall()

    progress_map: dict[int, dict[str, Any]] = {}
    solved_quiz_slugs: set[str] = set()
    if user:
        for row in conn.execute(
            """
            SELECT ulp.* FROM user_level_progress ulp
            JOIN levels l ON l.id = ulp.level_id
            WHERE ulp.user_id = ? AND l.world_id = ?
            """,
            (user["id"], world_id),
        ).fetchall():
            progress_map[row["level_id"]] = dict(row)

    graph_state = compute_world_mission_states(
        world["order_index"],
        levels,
        progress_map,
        solved_quiz_slugs,
        world_unlocked,
    )

    out_levels = []
    for lvl in levels:
        order_idx = lvl["order_index"]
        p = progress_map.get(lvl["id"])
        lvl_status = graph_state["status_by_order"].get(order_idx, "locked")
        node_meta = graph_state["nodes_meta"].get(order_idx, {})
        out_levels.append({
            "id": lvl["id"],
            "world_id": lvl["world_id"],
            "order_index": order_idx,
            "is_boss": bool(lvl["is_boss"]),
            "slug": lvl["slug"],
            "title_ru": lvl["title_ru"],
            "title_en": lvl["title_en"],
            "title_uz": lvl["title_uz"],
            "goal_ru": lvl["goal_ru"],
            "task_type": lvl["task_type"],
            "concept_tag": lvl["concept_tag"],
            "xp_reward": lvl["xp_reward"],
            "coin_reward": lvl["coin_reward"],
            "par_commands": lvl["par_commands"],
            "status": lvl_status,
            "stars": p["stars"] if p else 0,
            "best_commands": p["best_commands"] if p else None,
            "attempts": p["attempts"] if p else 0,
            "x": node_meta.get("x", 50),
            "y": node_meta.get("y", 50),
            "lane": node_meta.get("lane", "core"),
            "role": node_meta.get("role", "branch"),
            "prereqs": node_meta.get("prereqs", []),
        })

    topo = WORLD_TOPOLOGY.get(world["order_index"], {})
    return {
        "world": {
            "id": world["id"],
            "order_index": world["order_index"],
            "title_ru": world["title_ru"],
            "title_en": world["title_en"],
            "title_uz": world["title_uz"],
            "subtitle_ru": world["subtitle_ru"],
            "description_ru": world["description_ru"],
            "description_en": world["description_en"],
            "description_uz": world["description_uz"],
            "topics": json.loads(world["topics_json"]),
            "theme_color": world["theme_color"],
            "required_level": world["required_level"],
            "is_unlocked": world_unlocked,
            "unlock_rule_ru": topo.get("unlock_rule_ru", ""),
        },
        "levels": out_levels,
        "topology": {
            "key": graph_state["topology_key"],
            "name_ru": graph_state["topology_name_ru"],
            "edges": graph_state["edges"],
            "route_edges": graph_state.get("route_edges", []),
            "min_completed_for_boss": graph_state["min_completed_for_boss"],
            "boss_gate_any": graph_state["boss_gate_any"],
            "completed_count": graph_state["completed_count"],
            "bridge_unlocked_orders": graph_state["bridge_unlocked_orders"],
        },
        "quizzes": graph_state["quizzes"],
    }


@router.post("/{world_id}/quizzes/{quiz_slug}/submit")
def submit_world_quiz(
    world_id: int,
    quiz_slug: str,
    payload: QuizSubmitRequest,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    raise HTTPException(status_code=410, detail="Шифро-узлы отключены. Проходите миссии по порядку.")
