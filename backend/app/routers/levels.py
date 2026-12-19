"""Mission details, safe code execution, QuestGuide hints, and non-linear DAG level progress routes."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request

from app.core.deps import get_db, require_user
from app.core.security import rate_limiter
from app.game_engine.executor import evaluate_mission_run
from app.game_engine.questguide import quest_guide
from app.schemas.api import HintRequest, LevelRunRequest
from app.services.progression import (
    add_activity,
    award_rewards,
    evaluate_achievements,
    sync_world_unlocks,
    touch_daily_streak,
    update_quest_progress,
)
from app.services.world_graph import compute_world_mission_states

router = APIRouter(prefix="/api/levels", tags=["Levels"])


def _fetch_level_or_404(conn: sqlite3.Connection, level_id: int) -> sqlite3.Row:
    lvl = conn.execute(
        """
        SELECT l.*, w.order_index AS world_order,
               w.title_ru AS world_title_ru, w.title_en AS world_title_en, w.title_uz AS world_title_uz,
               w.theme_color AS world_theme_color
        FROM levels l
        JOIN worlds w ON w.id = l.world_id
        WHERE l.id = ? AND l.is_published = 1
        """,
        (level_id,),
    ).fetchone()
    if not lvl:
        raise HTTPException(status_code=404, detail="Миссия не найдена.")
    return lvl


def _sync_world_dag_unlocks(conn: sqlite3.Connection, user_id: int, world_id: int, world_order: int) -> tuple[dict[str, Any], list[sqlite3.Row]]:
    """Compute DAG eligibility for a world and persist any unlocked statuses to user_level_progress."""
    uwp = conn.execute(
        "SELECT is_unlocked FROM user_world_progress WHERE user_id = ? AND world_id = ?",
        (user_id, world_id),
    ).fetchone()
    world_unlocked = bool(uwp and uwp["is_unlocked"])

    levels = conn.execute(
        "SELECT * FROM levels WHERE world_id = ? AND is_published = 1 ORDER BY order_index ASC",
        (world_id,),
    ).fetchall()

    progress_map = {
        row["level_id"]: dict(row)
        for row in conn.execute(
            """
            SELECT ulp.* FROM user_level_progress ulp
            JOIN levels l ON l.id = ulp.level_id
            WHERE ulp.user_id = ? AND l.world_id = ?
            """,
            (user_id, world_id),
        ).fetchall()
    }

    graph_state = compute_world_mission_states(
        world_order,
        levels,
        progress_map,
        set(),
        world_unlocked,
    )

    for lvl in levels:
        eff_status = graph_state["status_by_order"].get(lvl["order_index"], "locked")
        existing = progress_map.get(lvl["id"])
        if eff_status == "unlocked" and (not existing or existing["status"] == "locked"):
            conn.execute(
                """
                INSERT INTO user_level_progress (user_id, level_id, status)
                VALUES (?, ?, 'unlocked')
                ON CONFLICT(user_id, level_id) DO UPDATE SET
                    status = CASE WHEN status = 'locked' THEN 'unlocked' ELSE status END
                """,
                (user_id, lvl["id"]),
            )
        elif eff_status == "locked" and existing and existing["status"] == "unlocked":
            conn.execute(
                "UPDATE user_level_progress SET status = 'locked' WHERE user_id = ? AND level_id = ? AND status = 'unlocked'",
                (user_id, lvl["id"]),
            )
    return graph_state, levels


def _pick_next_level_id(
    conn: sqlite3.Connection,
    user_id: int,
    levels: list[sqlite3.Row],
    status_by_order: dict[int, str],
    current_order: int,
    world_order: int,
) -> int | None:
    by_order = {lvl["order_index"]: lvl for lvl in levels}
    next_lvl = by_order.get(current_order + 1)
    if next_lvl and status_by_order.get(current_order + 1) in ("unlocked", "completed"):
        return next_lvl["id"]

    # After completing the Boss (or final mission in world), offer World N+1 Mission 1 if unlocked
    if not next_lvl:
        next_world_lvl = conn.execute(
            """
            SELECT l.id
            FROM levels l
            JOIN worlds w ON w.id = l.world_id
            JOIN user_world_progress uwp ON uwp.world_id = w.id AND uwp.user_id = ?
            WHERE w.order_index = ? AND w.is_published = 1 AND l.is_published = 1 AND uwp.is_unlocked = 1
            ORDER BY l.order_index ASC
            LIMIT 1
            """,
            (user_id, world_order + 1),
        ).fetchone()
        if next_world_lvl:
            return next_world_lvl["id"]

    return None


def _ensure_level_unlocked(conn: sqlite3.Connection, user_id: int, lvl: sqlite3.Row) -> sqlite3.Row | None:
    sync_world_unlocks(conn, user_id)
    prog = conn.execute(
        "SELECT * FROM user_level_progress WHERE user_id = ? AND level_id = ?",
        (user_id, lvl["id"]),
    ).fetchone()
    if prog and prog["status"] in ("unlocked", "completed"):
        return prog

    _sync_world_dag_unlocks(conn, user_id, lvl["world_id"], lvl["world_order"])
    return conn.execute(
        "SELECT * FROM user_level_progress WHERE user_id = ? AND level_id = ?",
        (user_id, lvl["id"]),
    ).fetchone()


@router.get("/{level_id}")
def get_level(
    level_id: int,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    lvl = _fetch_level_or_404(conn, level_id)
    prog = _ensure_level_unlocked(conn, user["id"], lvl)
    if not prog or prog["status"] == "locked":
        raise HTTPException(status_code=403, detail="Сначала пройдите предыдущую миссию этого сектора.")

    graph_state, world_levels = _sync_world_dag_unlocks(conn, user["id"], lvl["world_id"], lvl["world_order"])
    next_level_id = _pick_next_level_id(
        conn,
        user["id"],
        world_levels,
        graph_state["status_by_order"],
        lvl["order_index"],
        lvl["world_order"],
    )

    visible_tests = [
        {
            "name": t["name"],
            "initial_env": json.loads(t["initial_env_json"]),
        }
        for t in conn.execute(
            "SELECT name, initial_env_json FROM level_tests WHERE level_id = ? AND is_hidden = 0 ORDER BY test_order ASC",
            (level_id,),
        ).fetchall()
    ]

    return {
        "level": {
            "id": lvl["id"],
            "world_id": lvl["world_id"],
            "world_order": lvl["world_order"],
            "world_title_ru": lvl["world_title_ru"],
            "world_title_en": lvl["world_title_en"],
            "world_title_uz": lvl["world_title_uz"],
            "world_theme_color": lvl["world_theme_color"],
            "order_index": lvl["order_index"],
            "is_boss": bool(lvl["is_boss"]),
            "slug": lvl["slug"],
            "title_ru": lvl["title_ru"],
            "title_en": lvl["title_en"],
            "title_uz": lvl["title_uz"],
            "story_ru": lvl["story_ru"],
            "goal_ru": lvl["goal_ru"],
            "instructions_ru": lvl["instructions_ru"],
            "task_type": lvl["task_type"],
            "concept_tag": lvl["concept_tag"],
            "allowed_commands": json.loads(lvl["allowed_commands_json"]),
            "starter_code": lvl["starter_code"],
            "grid_width": lvl["grid_width"],
            "grid_height": lvl["grid_height"],
            "start_x": lvl["start_x"],
            "start_y": lvl["start_y"],
            "start_dir": lvl["start_dir"],
            "grid": json.loads(lvl["grid_json"]),
            "xp_reward": lvl["xp_reward"],
            "coin_reward": lvl["coin_reward"],
            "par_commands": lvl["par_commands"],
            "visible_tests": visible_tests,
            "next_level_id": next_level_id,
        },
        "progress": dict(prog),
    }


@router.get("/{level_id}/progress")
def get_level_progress(
    level_id: int,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    _fetch_level_or_404(conn, level_id)
    prog = conn.execute(
        "SELECT * FROM user_level_progress WHERE user_id = ? AND level_id = ?",
        (user["id"], level_id),
    ).fetchone()
    return {"progress": dict(prog) if prog else {"status": "locked", "stars": 0, "attempts": 0}}


@router.post("/{level_id}/hint")
def get_level_hint(
    level_id: int,
    payload: HintRequest,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    lvl = _fetch_level_or_404(conn, level_id)
    prog = _ensure_level_unlocked(conn, user["id"], lvl)
    if not prog or prog["status"] == "locked":
        raise HTTPException(status_code=403, detail="Миссия ещё не открыта.")

    new_hints = max(prog["hints_used"], payload.tier)
    conn.execute(
        "UPDATE user_level_progress SET hints_used = ?, updated_at = datetime('now') WHERE id = ?",
        (new_hints, prog["id"]),
    )
    hint_data = quest_guide.get_hint(dict(lvl), payload.tier)
    return {"hint": hint_data, "hints_used": new_hints}


@router.post("/{level_id}/run")
def run_level_code(
    level_id: int,
    payload: LevelRunRequest,
    request: Request,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    rate_limiter.check(f"run:{user['id']}", limit=45, window_seconds=60)
    lvl = _fetch_level_or_404(conn, level_id)
    prog = _ensure_level_unlocked(conn, user["id"], lvl)
    if not prog or prog["status"] == "locked":
        raise HTTPException(status_code=403, detail="Сначала откройте эту миссию.")

    tests = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM level_tests WHERE level_id = ? ORDER BY test_order ASC",
            (level_id,),
        ).fetchall()
    ]

    result = evaluate_mission_run(dict(lvl), tests, payload.code)
    diagnosis = quest_guide.diagnose(dict(lvl), payload.code, result.get("error"), result.get("failure_reason"))

    new_attempts = prog["attempts"] + 1
    effective_hints = max(prog["hints_used"], payload.hints_used)
    clamped_study_seconds = min(payload.study_seconds_delta, 60)
    conn.execute(
        """
        UPDATE user_profiles
        SET total_attempts = total_attempts + 1,
            study_seconds = study_seconds + ?,
            updated_at = datetime('now')
        WHERE user_id = ?
        """,
        (clamped_study_seconds, user["id"]),
    )

    rewards_summary = {
        "xp_awarded": 0,
        "coins_awarded": 0,
        "leveled_up": False,
        "new_level": None,
        "new_rank": None,
    }
    newly_unlocked_worlds: list[str] = []
    newly_unlocked_achievements: list[dict[str, Any]] = []
    next_level_id: int | None = None

    if result["success"]:
        touch_daily_streak(conn, user["id"])
        is_first_completion = not bool(prog["first_reward_claimed"])
        is_perfect = result["stars"] == 3 and effective_hints == 0 and new_attempts == 1
        best_cmds = result["commands_count"]
        if prog["best_commands"] is not None:
            best_cmds = min(prog["best_commands"], best_cmds)
        best_stars = max(prog["stars"], result["stars"])

        conn.execute(
            """
            UPDATE user_level_progress
            SET status = 'completed',
                stars = ?,
                best_commands = ?,
                attempts = ?,
                hints_used = ?,
                perfect_run = CASE WHEN perfect_run = 1 OR ? = 1 THEN 1 ELSE 0 END,
                first_reward_claimed = 1,
                last_code = ?,
                completed_at = COALESCE(completed_at, datetime('now')),
                updated_at = datetime('now')
            WHERE id = ?
            """,
            (best_stars, best_cmds, new_attempts, effective_hints, 1 if is_perfect else 0, payload.code, prog["id"]),
        )

        if is_perfect and not prog["perfect_run"]:
            conn.execute(
                "UPDATE user_profiles SET perfect_runs = perfect_runs + 1 WHERE user_id = ?",
                (user["id"],),
            )

        if is_first_completion:
            bonus_coins = (5 if lvl["is_boss"] else 1) if result["stars"] == 3 else 0
            rewards_summary = award_rewards(
                conn,
                user["id"],
                lvl["xp_reward"],
                lvl["coin_reward"] + bonus_coins,
                "level_clear",
                str(level_id),
                f"Пройдена миссия: {lvl['title_ru']}",
                idempotency_key=f"level-{user['id']}-{level_id}",
            )
            add_activity(
                conn,
                user["id"],
                "level_clear",
                f"Пройдена миссия «{lvl['title_ru']}»",
                f"{result['stars']}★ · {result['commands_count']} команд",
                rewards_summary["xp_awarded"],
                rewards_summary["coins_awarded"],
            )

        if lvl["is_boss"]:
            conn.execute(
                """
                UPDATE user_world_progress
                SET boss_defeated = 1, completed_at = COALESCE(completed_at, datetime('now'))
                WHERE user_id = ? AND world_id = ?
                """,
                (user["id"], lvl["world_id"]),
            )

        newly_unlocked_worlds = sync_world_unlocks(conn, user["id"])

        # Unlock strictly next sequential mission (or next world's first mission after Boss)
        graph_state, world_levels = _sync_world_dag_unlocks(conn, user["id"], lvl["world_id"], lvl["world_order"])
        next_level_id = _pick_next_level_id(
            conn,
            user["id"],
            world_levels,
            graph_state["status_by_order"],
            lvl["order_index"],
            lvl["world_order"],
        )

        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        credit_cur = conn.execute(
            "INSERT OR IGNORE INTO quest_level_credits (user_id, level_id, credit_date) VALUES (?, ?, ?)",
            (user["id"], level_id, today),
        )
        credited_today = credit_cur.rowcount == 1
        counts_for_quests = is_first_completion or credited_today

        feats = result.get("features_used", {})
        quest_deltas = {
            "levels_completed": 1 if counts_for_quests else 0,
            "no_hint_win": 1 if (counts_for_quests and effective_hints == 0) else 0,
            "items_collected": result["crystals_collected"] if counts_for_quests else 0,
            "loop_used": 1 if (counts_for_quests and (feats.get("used_for") or feats.get("used_while"))) else 0,
            "bosses_defeated": 1 if (counts_for_quests and lvl["is_boss"]) else 0,
            "perfect_runs": 1 if (counts_for_quests and result["stars"] == 3) else 0,
        }
        update_quest_progress(conn, user["id"], quest_deltas)
        newly_unlocked_achievements = evaluate_achievements(conn, user["id"])
    else:
        conn.execute(
            "UPDATE user_level_progress SET attempts = ?, hints_used = ?, last_code = ?, updated_at = datetime('now') WHERE id = ?",
            (new_attempts, effective_hints, payload.code, prog["id"]),
        )

    return {
        **result,
        "questguide": diagnosis,
        "rewards": rewards_summary,
        "next_level_id": next_level_id,
        "newly_unlocked_worlds": newly_unlocked_worlds,
        "newly_unlocked_achievements": newly_unlocked_achievements,
    }
