"""Daily Quests, Weekly Challenges, and Daily Practice Reward routes."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.core.deps import get_db, require_user
from app.services.progression import (
    _current_period_keys,
    add_activity,
    award_rewards,
    evaluate_achievements,
    touch_daily_streak,
)

router = APIRouter(prefix="/api/quests", tags=["Quests"])


def _list_quests_by_type(conn: sqlite3.Connection, user_id: int, quest_type: str) -> list[dict[str, Any]]:
    daily_key, weekly_key = _current_period_keys()
    period_key = daily_key if quest_type == "daily" else weekly_key
    quests = conn.execute(
        "SELECT * FROM quests WHERE quest_type = ? ORDER BY id ASC",
        (quest_type,),
    ).fetchall()
    out = []
    for q in quests:
        uq = conn.execute(
            "SELECT progress, completed, claimed FROM user_quests WHERE user_id = ? AND quest_id = ? AND period_key = ?",
            (user_id, q["id"], period_key),
        ).fetchone()
        out.append({
            **dict(q),
            "period_key": period_key,
            "progress": uq["progress"] if uq else 0,
            "completed": bool(uq["completed"]) if uq else False,
            "claimed": bool(uq["claimed"]) if uq else False,
        })
    return out


@router.get("/daily")
def get_daily_quests(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    daily_claimed = conn.execute(
        "SELECT 1 FROM daily_reward_claims WHERE user_id = ? AND claim_date = ?",
        (user["id"], today),
    ).fetchone() is not None
    return {
        "quests": _list_quests_by_type(conn, user["id"], "daily"),
        "daily_reward_claimed": daily_claimed,
    }


@router.get("/weekly")
def get_weekly_quests(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    return {"quests": _list_quests_by_type(conn, user["id"], "weekly")}


@router.post("/{quest_id}/claim")
def claim_quest(
    quest_id: int,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    q = conn.execute("SELECT * FROM quests WHERE id = ?", (quest_id,)).fetchone()
    if not q:
        raise HTTPException(status_code=404, detail="Задание не найдено.")

    daily_key, weekly_key = _current_period_keys()
    period_key = daily_key if q["quest_type"] == "daily" else weekly_key

    uq = conn.execute(
        "SELECT * FROM user_quests WHERE user_id = ? AND quest_id = ? AND period_key = ?",
        (user["id"], quest_id, period_key),
    ).fetchone()
    if not uq or not uq["completed"]:
        raise HTTPException(status_code=400, detail="Задание ещё не выполнено.")
    if uq["claimed"]:
        raise HTTPException(status_code=409, detail="Награда за это задание уже получена.")

    cur = conn.execute(
        "UPDATE user_quests SET claimed = 1, updated_at = datetime('now') WHERE id = ? AND claimed = 0 AND completed = 1",
        (uq["id"],),
    )
    if cur.rowcount != 1:
        raise HTTPException(status_code=409, detail="Награда за это задание уже получена.")
    rewards = award_rewards(
        conn,
        user["id"],
        q["xp_reward"],
        q["coin_reward"],
        "quest_claim",
        str(quest_id),
        f"Выполнено задание: {q['title_ru']}",
        idempotency_key=f"quest-{user['id']}-{quest_id}-{period_key}",
    )
    add_activity(
        conn,
        user["id"],
        "quest_claim",
        f"Награда за задание «{q['title_ru']}»",
        q["description_ru"],
        rewards["xp_awarded"],
        rewards["coins_awarded"],
    )
    unlocked = evaluate_achievements(conn, user["id"])
    return {"rewards": rewards, "unlocked_achievements": unlocked}


@router.post("/daily-reward")
def claim_daily_practice_reward(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    exists = conn.execute(
        "SELECT 1 FROM daily_reward_claims WHERE user_id = ? AND claim_date = ?",
        (user["id"], today),
    ).fetchone()
    if exists:
        raise HTTPException(status_code=409, detail="Ежедневный бонус за сегодня уже получен.")

    has_activity = conn.execute(
        """
        SELECT 1 FROM user_level_progress
        WHERE user_id = ? AND date(updated_at) = ?
        LIMIT 1
        """,
        (user["id"], today),
    ).fetchone() or conn.execute(
        """
        SELECT 1 FROM quest_level_credits
        WHERE user_id = ? AND credit_date = ?
        LIMIT 1
        """,
        (user["id"], today),
    ).fetchone()
    if not has_activity:
        raise HTTPException(
            status_code=400,
            detail="Сначала запустите или пройдите хотя бы одну миссию сегодня, чтобы получить ежедневный бонус.",
        )

    cur = conn.execute(
        "INSERT OR IGNORE INTO daily_reward_claims (user_id, claim_date, xp_reward, coin_reward) VALUES (?, ?, 10, 3)",
        (user["id"], today),
    )
    if cur.rowcount != 1:
        raise HTTPException(status_code=409, detail="Ежедневный бонус за сегодня уже получен.")
    touch_daily_streak(conn, user["id"])
    rewards = award_rewards(
        conn,
        user["id"],
        10,
        3,
        "daily_reward",
        today,
        "Ежедневный бонус за учебную активность",
        idempotency_key=f"daily-{user['id']}-{today}",
    )
    add_activity(conn, user["id"], "daily_reward", "Ежедневный бонус за практику", today, 10, 3)
    unlocked = evaluate_achievements(conn, user["id"])
    return {"rewards": rewards, "unlocked_achievements": unlocked}
