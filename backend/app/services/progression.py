"""Player progression, 50-level XP curve, ranks, atomic currency, quests & achievements."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timedelta, timezone
from typing import Any


def xp_for_level(level: int) -> int:
    """Cumulative XP required to reach `level` (Level 1 = 0, Level 2 = 250, Level 3 = 580, ...)."""
    if level <= 1:
        return 0
    d = level - 1
    return 210 * d + 40 * d * d


def compute_level_from_xp(xp: int) -> int:
    level = 1
    while level < 60 and xp >= xp_for_level(level + 1):
        level += 1
    return level


def rank_for_level(level: int) -> str:
    if level <= 5:
        return "Rookie"
    if level <= 10:
        return "Coder"
    if level <= 15:
        return "Developer"
    if level <= 20:
        return "Engineer"
    if level <= 30:
        return "Specialist"
    if level <= 40:
        return "Architect"
    return "Master"


def level_progress_summary(xp: int, level: int) -> dict[str, Any]:
    curr_floor = xp_for_level(level)
    next_floor = xp_for_level(level + 1)
    span = max(1, next_floor - curr_floor)
    in_level = max(0, xp - curr_floor)
    pct = min(100, round((in_level / span) * 100))
    return {
        "xp": xp,
        "level": level,
        "rank": rank_for_level(level),
        "current_level_xp": curr_floor,
        "next_level_xp": next_floor,
        "xp_to_next": max(0, next_floor - xp),
        "progress_percent": pct,
    }


def add_notification(conn: sqlite3.Connection, user_id: int, notif_type: str, title: str, message: str) -> None:
    conn.execute(
        "INSERT INTO notifications (user_id, notif_type, title, message) VALUES (?, ?, ?, ?)",
        (user_id, notif_type, title, message),
    )


def add_activity(
    conn: sqlite3.Connection,
    user_id: int,
    event_type: str,
    title: str,
    details: str = "",
    xp_delta: int = 0,
    coin_delta: int = 0,
) -> None:
    conn.execute(
        """
        INSERT INTO activity_log (user_id, event_type, title, details, xp_delta, coin_delta)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (user_id, event_type, title, details, xp_delta, coin_delta),
    )


def award_rewards(
    conn: sqlite3.Connection,
    user_id: int,
    xp_amount: int,
    coin_amount: int,
    source_type: str,
    source_id: str,
    description: str,
    idempotency_key: str | None = None,
) -> dict[str, Any]:
    """Atomically credit XP and ByteCoins with idempotency protection."""
    profile = conn.execute(
        "SELECT xp, level, rank_title, byte_coins FROM user_profiles WHERE user_id = ?",
        (user_id,),
    ).fetchone()
    if not profile:
        return {"xp_awarded": 0, "coins_awarded": 0, "leveled_up": False, "new_level": 1}

    actual_xp = 0
    actual_coins = 0

    if xp_amount > 0:
        if idempotency_key:
            exists = conn.execute(
                "SELECT 1 FROM xp_transactions WHERE idempotency_key = ?",
                (f"xp:{idempotency_key}",),
            ).fetchone()
        else:
            exists = None
        if not exists:
            conn.execute(
                """
                INSERT INTO xp_transactions (user_id, amount, source_type, source_id, description, idempotency_key)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (user_id, xp_amount, source_type, source_id, description, f"xp:{idempotency_key}" if idempotency_key else None),
            )
            actual_xp = xp_amount

    if coin_amount > 0:
        if idempotency_key:
            exists = conn.execute(
                "SELECT 1 FROM coin_transactions WHERE idempotency_key = ?",
                (f"coin:{idempotency_key}",),
            ).fetchone()
        else:
            exists = None
        if not exists:
            new_balance = profile["byte_coins"] + coin_amount
            conn.execute(
                """
                INSERT INTO coin_transactions (user_id, amount, balance_after, source_type, source_id, description, idempotency_key)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (user_id, coin_amount, new_balance, source_type, source_id, description, f"coin:{idempotency_key}" if idempotency_key else None),
            )
            actual_coins = coin_amount

    new_xp = profile["xp"] + actual_xp
    new_coins = profile["byte_coins"] + actual_coins
    old_level = profile["level"]
    new_level = compute_level_from_xp(new_xp)
    old_rank = profile["rank_title"]
    new_rank = rank_for_level(new_level)
    leveled_up = new_level > old_level

    if leveled_up:
        conn.execute(
            """
            UPDATE user_profiles
            SET xp = ?, level = ?, rank_title = ?, byte_coins = ?,
                last_level_up_at = datetime('now'), updated_at = datetime('now')
            WHERE user_id = ?
            """,
            (new_xp, new_level, new_rank, new_coins, user_id),
        )
        add_notification(
            conn,
            user_id,
            "level_up",
            f"Новый уровень: {new_level}!",
            f"Вы достигли {new_level} уровня. Текущий ранг: {new_rank}.",
        )
        if new_rank != old_rank:
            add_notification(
                conn,
                user_id,
                "rank_up",
                f"Новый ранг: {new_rank}!",
                f"Поздравляем с повышением до ранга {new_rank}.",
            )
    elif actual_xp > 0 or actual_coins > 0:
        conn.execute(
            """
            UPDATE user_profiles
            SET xp = ?, byte_coins = ?, updated_at = datetime('now')
            WHERE user_id = ?
            """,
            (new_xp, new_coins, user_id),
        )

    return {
        "xp_awarded": actual_xp,
        "coins_awarded": actual_coins,
        "leveled_up": leveled_up,
        "old_level": old_level,
        "new_level": new_level,
        "new_rank": new_rank,
        "total_xp": new_xp,
        "byte_coins": new_coins,
    }


def touch_daily_streak(conn: sqlite3.Connection, user_id: int) -> None:
    profile = conn.execute(
        "SELECT streak_days, last_practice_date FROM user_profiles WHERE user_id = ?",
        (user_id,),
    ).fetchone()
    if not profile:
        return
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    yesterday = (datetime.now(timezone.utc) - timedelta(days=1)).strftime("%Y-%m-%d")
    last_date = profile["last_practice_date"]
    if last_date == today:
        return
    new_streak = (profile["streak_days"] + 1) if last_date == yesterday else 1
    conn.execute(
        "UPDATE user_profiles SET streak_days = ?, last_practice_date = ?, updated_at = datetime('now') WHERE user_id = ?",
        (new_streak, today, user_id),
    )


def sync_world_unlocks(conn: sqlite3.Connection, user_id: int) -> list[str]:
    """Unlock each subsequent world only after defeating the boss of the previous sector."""
    from app.services.world_graph import is_world_eligible

    profile = conn.execute("SELECT level FROM user_profiles WHERE user_id = ?", (user_id,)).fetchone()
    player_level = profile["level"] if profile else 1

    worlds = conn.execute(
        "SELECT id, order_index, title_ru, required_level FROM worlds WHERE is_published = 1 ORDER BY order_index ASC"
    ).fetchall()

    progress_rows = conn.execute(
        "SELECT world_id, is_unlocked, boss_defeated FROM user_world_progress WHERE user_id = ?",
        (user_id,),
    ).fetchall()
    prog_by_wid = {row["world_id"]: row for row in progress_rows}

    defeated_orders = {
        w["order_index"]
        for w in worlds
        if (p := prog_by_wid.get(w["id"])) and p["boss_defeated"]
    }

    newly_unlocked: list[str] = []

    for w in worlds:
        existing = prog_by_wid.get(w["id"])
        is_unlocked = bool(existing and existing["is_unlocked"])

        should_unlock = is_world_eligible(
            w["order_index"],
            defeated_orders,
            player_level,
            w["required_level"],
        )
        if should_unlock and not is_unlocked:
            conn.execute(
                """
                INSERT INTO user_world_progress (user_id, world_id, is_unlocked, unlocked_at)
                VALUES (?, ?, 1, datetime('now'))
                ON CONFLICT(user_id, world_id) DO UPDATE SET is_unlocked = 1, unlocked_at = COALESCE(unlocked_at, datetime('now'))
                """,
                (user_id, w["id"]),
            )
            first_lvl = conn.execute(
                "SELECT id FROM levels WHERE world_id = ? AND is_published = 1 ORDER BY order_index ASC LIMIT 1",
                (w["id"],),
            ).fetchone()
            if first_lvl:
                conn.execute(
                    """
                    INSERT INTO user_level_progress (user_id, level_id, status)
                    VALUES (?, ?, 'unlocked')
                    ON CONFLICT(user_id, level_id) DO UPDATE SET
                        status = CASE WHEN status = 'locked' THEN 'unlocked' ELSE status END
                    """,
                    (user_id, first_lvl["id"]),
                )
            if w["order_index"] > 1:
                newly_unlocked.append(w["title_ru"])
                add_notification(
                    conn,
                    user_id,
                    "world_unlocked",
                    f"Открыт новый сектор: {w['title_ru']}!",
                    f"Сектор «{w['title_ru']}» теперь открыт на галактической карте.",
                )
                add_activity(conn, user_id, "world_unlocked", f"Открыт сектор {w['title_ru']}")

    return newly_unlocked


def _current_period_keys() -> tuple[str, str]:
    now = datetime.now(timezone.utc)
    daily_key = now.strftime("%Y-%m-%d")
    iso_year, iso_week, _ = now.isocalendar()
    weekly_key = f"{iso_year}-W{iso_week:02d}"
    return daily_key, weekly_key


def update_quest_progress(
    conn: sqlite3.Connection,
    user_id: int,
    metrics_delta: dict[str, int],
) -> list[dict[str, Any]]:
    daily_key, weekly_key = _current_period_keys()
    quests = conn.execute("SELECT * FROM quests").fetchall()
    completed_now: list[dict[str, Any]] = []

    for q in quests:
        delta = metrics_delta.get(q["metric_type"], 0)
        if delta <= 0:
            continue
        period_key = daily_key if q["quest_type"] == "daily" else weekly_key
        row = conn.execute(
            "SELECT id, progress, completed FROM user_quests WHERE user_id = ? AND quest_id = ? AND period_key = ?",
            (user_id, q["id"], period_key),
        ).fetchone()
        prev_prog = row["progress"] if row else 0
        was_completed = bool(row and row["completed"])
        new_prog = min(q["target_value"], prev_prog + delta)
        is_completed = 1 if new_prog >= q["target_value"] else 0

        conn.execute(
            """
            INSERT INTO user_quests (user_id, quest_id, period_key, progress, completed, updated_at)
            VALUES (?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(user_id, quest_id, period_key) DO UPDATE SET
                progress = ?,
                completed = ?,
                updated_at = datetime('now')
            """,
            (user_id, q["id"], period_key, new_prog, is_completed, new_prog, is_completed),
        )
        if is_completed and not was_completed:
            add_notification(
                conn,
                user_id,
                "quest_completed",
                f"Задание выполнено: {q['title_ru']}",
                "Заберите награду в разделе Задания или на Dashboard!",
            )
            completed_now.append({"id": q["id"], "title": q["title_ru"]})
    return completed_now


def evaluate_achievements(conn: sqlite3.Connection, user_id: int) -> list[dict[str, Any]]:
    """Evaluate all achievements against persisted database state and unlock earned ones."""
    profile = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user_id,)).fetchone()
    if not profile:
        return []

    missions_completed = conn.execute(
        "SELECT COUNT(*) FROM user_level_progress WHERE user_id = ? AND status = 'completed'",
        (user_id,),
    ).fetchone()[0]
    total_stars = conn.execute(
        "SELECT COALESCE(SUM(stars), 0) FROM user_level_progress WHERE user_id = ?",
        (user_id,),
    ).fetchone()[0]
    no_hint_wins = conn.execute(
        "SELECT COUNT(*) FROM user_level_progress WHERE user_id = ? AND status = 'completed' AND hints_used = 0",
        (user_id,),
    ).fetchone()[0]
    worlds_unlocked_count = conn.execute(
        "SELECT COUNT(*) FROM user_world_progress WHERE user_id = ? AND is_unlocked = 1",
        (user_id,),
    ).fetchone()[0]
    worlds_completed_count = conn.execute(
        "SELECT COUNT(*) FROM user_world_progress WHERE user_id = ? AND boss_defeated = 1",
        (user_id,),
    ).fetchone()[0]
    completed_world_orders = {
        row["order_index"]
        for row in conn.execute(
            """
            SELECT w.order_index FROM user_world_progress uwp
            JOIN worlds w ON w.id = uwp.world_id
            WHERE uwp.user_id = ? AND uwp.boss_defeated = 1
            """,
            (user_id,),
        ).fetchall()
    }
    skins_owned = conn.execute(
        "SELECT COUNT(*) FROM user_inventory WHERE user_id = ?",
        (user_id,),
    ).fetchone()[0]
    shop_purchases = conn.execute(
        "SELECT COUNT(*) FROM user_inventory WHERE user_id = ? AND acquired_via = 'shop'",
        (user_id,),
    ).fetchone()[0]
    quests_claimed = conn.execute(
        "SELECT COUNT(*) FROM user_quests WHERE user_id = ? AND claimed = 1",
        (user_id,),
    ).fetchone()[0]
    equipped = conn.execute(
        "SELECT glow_color, accessory_visor, accessory_crest FROM user_equipped_items WHERE user_id = ?",
        (user_id,),
    ).fetchone()
    customized_robot = 1 if (
        equipped and (
            equipped["glow_color"] != "#22D3EE"
            or equipped["accessory_visor"] != "standard"
            or equipped["accessory_crest"] != "none"
        )
    ) else 0

    existing_ids = {
        row["achievement_id"]
        for row in conn.execute("SELECT achievement_id FROM user_achievements WHERE user_id = ?", (user_id,)).fetchall()
    }

    all_ach = conn.execute("SELECT * FROM achievements").fetchall()
    unlocked_now: list[dict[str, Any]] = []

    for ach in all_ach:
        if ach["id"] in existing_ids:
            continue
        ctype = ach["condition_type"]
        cval = ach["condition_value"]
        met = False

        if ctype == "missions_completed":
            met = missions_completed >= cval
        elif ctype == "world_completed":
            met = cval in completed_world_orders
        elif ctype == "worlds_completed_count":
            met = worlds_completed_count >= cval
        elif ctype == "worlds_unlocked_count":
            met = worlds_unlocked_count >= cval
        elif ctype == "perfect_runs":
            met = profile["perfect_runs"] >= cval
        elif ctype == "no_hint_wins":
            met = no_hint_wins >= cval
        elif ctype == "total_stars":
            met = total_stars >= cval
        elif ctype == "skins_owned":
            met = skins_owned >= cval
        elif ctype == "shop_purchases":
            met = shop_purchases >= cval
        elif ctype == "customized_robot":
            met = customized_robot >= cval
        elif ctype == "quests_claimed":
            met = quests_claimed >= cval
        elif ctype == "streak_days":
            met = profile["streak_days"] >= cval
        elif ctype == "player_level":
            met = profile["level"] >= cval

        if met:
            conn.execute(
                "INSERT OR IGNORE INTO user_achievements (user_id, achievement_id) VALUES (?, ?)",
                (user_id, ach["id"]),
            )
            award_rewards(
                conn,
                user_id,
                ach["xp_reward"],
                ach["coin_reward"],
                "achievement",
                str(ach["id"]),
                f"Достижение: {ach['title_ru']}",
                idempotency_key=f"ach-{user_id}-{ach['id']}",
            )
            add_notification(
                conn,
                user_id,
                "achievement",
                f"Достижение получено: {ach['title_ru']}",
                f"+{ach['xp_reward']} XP и +{ach['coin_reward']} ByteCoins!",
            )
            add_activity(
                conn,
                user_id,
                "achievement",
                f"Достижение: {ach['title_ru']}",
                ach["description_ru"],
                ach["xp_reward"],
                ach["coin_reward"],
            )
            unlocked_now.append({
                "id": ach["id"],
                "slug": ach["slug"],
                "title": ach["title_ru"],
                "rarity": ach["rarity"],
                "xp_reward": ach["xp_reward"],
                "coin_reward": ach["coin_reward"],
            })

    return unlocked_now
