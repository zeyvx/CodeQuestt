"""Database seeding and new-user initialization service."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta, timezone

from seed.catalog_data import ACHIEVEMENTS, QUESTS, ROBOT_SKINS
from seed.missions_data import WORLDS, build_all_missions


def seed_database(conn: sqlite3.Connection) -> None:
    """Idempotently populate worlds, 110 levels + tests, 40 skins, 32 achievements, and quests."""
    world_count = conn.execute("SELECT COUNT(*) FROM worlds").fetchone()[0]
    if world_count == 0:
        for w in WORLDS:
            conn.execute(
                """
                INSERT INTO worlds (
                    slug, order_index, title_ru, title_en, title_uz, subtitle_ru,
                    description_ru, description_en, description_uz,
                    topics_json, required_level, theme_color, cover_key, is_published
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                (
                    w["slug"], w["order_index"], w["title_ru"], w["title_en"], w["title_uz"],
                    w["subtitle_ru"], w["description_ru"], w["description_en"], w["description_uz"],
                    json.dumps(w["topics"], ensure_ascii=False),
                    w["required_level"], w["theme_color"], w["cover_key"],
                ),
            )

    world_id_by_order = {
        row["order_index"]: row["id"]
        for row in conn.execute("SELECT id, order_index FROM worlds").fetchall()
    }

    level_count = conn.execute("SELECT COUNT(*) FROM levels").fetchone()[0]
    if level_count == 0:
        missions = build_all_missions()
        for m in missions:
            world_id = world_id_by_order[m["world_order"]]
            cur = conn.execute(
                """
                INSERT INTO levels (
                    world_id, order_index, is_boss, slug,
                    title_ru, title_en, title_uz,
                    story_ru, goal_ru, instructions_ru,
                    task_type, concept_tag, allowed_commands_json,
                    starter_code, solution_code,
                    grid_width, grid_height, start_x, start_y, start_dir, grid_json,
                    xp_reward, coin_reward, par_commands, hints_json, is_published
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                (
                    world_id, m["order_index"], m["is_boss"], m["slug"],
                    m["title_ru"], m["title_en"], m["title_uz"],
                    m["story_ru"], m["goal_ru"], m["instructions_ru"],
                    m["task_type"], m["concept_tag"], m["allowed_commands_json"],
                    m["starter_code"], m["solution_code"],
                    m["grid_width"], m["grid_height"], m["start_x"], m["start_y"], m["start_dir"], m["grid_json"],
                    m["xp_reward"], m["coin_reward"], m["par_commands"], m["hints_json"],
                ),
            )
            level_id = cur.lastrowid
            for t in m["tests"]:
                conn.execute(
                    """
                    INSERT INTO level_tests (level_id, test_order, name, initial_env_json, expected_goal_json, is_hidden)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        level_id,
                        t["test_order"],
                        t["name"],
                        json.dumps(t["initial_env"], ensure_ascii=False),
                        json.dumps(t["expected_goal"], ensure_ascii=False),
                        1 if t["is_hidden"] else 0,
                    ),
                )

    skin_count = conn.execute("SELECT COUNT(*) FROM robot_skins").fetchone()[0]
    if skin_count == 0:
        for s in ROBOT_SKINS:
            conn.execute(
                """
                INSERT INTO robot_skins (
                    slug, name, description_ru, description_en, description_uz,
                    rarity, price, required_level,
                    primary_color, secondary_color, accent_color,
                    visor_style, chassis_shape, unlock_condition_ru, is_starter, is_available
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                s,
            )

    ach_count = conn.execute("SELECT COUNT(*) FROM achievements").fetchone()[0]
    if ach_count == 0:
        for a in ACHIEVEMENTS:
            conn.execute(
                """
                INSERT INTO achievements (
                    slug, title_ru, title_en, title_uz, description_ru,
                    icon_name, rarity, condition_type, condition_value, xp_reward, coin_reward
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                a,
            )

    quest_count = conn.execute("SELECT COUNT(*) FROM quests").fetchone()[0]
    if quest_count == 0:
        now = datetime.now(timezone.utc)
        starts_at = now.strftime("%Y-%m-%d 00:00:00")
        ends_at = (now + timedelta(days=3650)).strftime("%Y-%m-%d 23:59:59")
        for q in QUESTS:
            conn.execute(
                """
                INSERT INTO quests (
                    slug, quest_type, title_ru, title_en, title_uz,
                    description_ru, metric_type, target_value, xp_reward, coin_reward, starts_at, ends_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (*q, starts_at, ends_at),
            )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS seed_meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS quest_level_credits (
            user_id INTEGER NOT NULL,
            level_id INTEGER NOT NULL,
            credit_date TEXT NOT NULL,
            PRIMARY KEY (user_id, level_id, credit_date),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (level_id) REFERENCES levels(id) ON DELETE CASCADE
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS user_quiz_progress (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            world_id INTEGER NOT NULL,
            quiz_slug TEXT NOT NULL,
            solved INTEGER NOT NULL DEFAULT 0 CHECK (solved IN (0, 1)),
            attempts INTEGER NOT NULL DEFAULT 0,
            solved_at TEXT,
            UNIQUE (user_id, world_id, quiz_slug),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (world_id) REFERENCES worlds(id) ON DELETE CASCADE
        )
        """
    )

    CATALOG_VERSION = "2026-12-v2"
    ver_row = conn.execute(
        "SELECT value FROM seed_meta WHERE key = 'catalog_version'"
    ).fetchone()
    if not ver_row or ver_row["value"] != CATALOG_VERSION:
        for q in QUESTS:
            conn.execute(
                """
                UPDATE quests SET
                    description_ru = ?,
                    xp_reward = ?,
                    coin_reward = ?
                WHERE slug = ?
                """,
                (q[5], q[8], q[9], q[0]),
            )
        for s in ROBOT_SKINS:
            conn.execute(
                """
                UPDATE robot_skins SET
                    description_ru = ?,
                    description_en = ?,
                    price = ?,
                    required_level = ?,
                    unlock_condition_ru = ?
                WHERE slug = ?
                """,
                (s[2], s[3], s[6], s[7], s[13], s[0]),
            )
        for a in ACHIEVEMENTS:
            conn.execute(
                """
                UPDATE achievements SET
                    description_ru = ?,
                    xp_reward = ?,
                    coin_reward = ?
                WHERE slug = ?
                """,
                (a[4], a[9], a[10], a[0]),
            )
        for w in WORLDS:
            conn.execute(
                """
                UPDATE worlds SET
                    description_ru = ?,
                    description_en = ?,
                    description_uz = ?,
                    topics_json = ?,
                    required_level = ?
                WHERE slug = ?
                """,
                (
                    w["description_ru"],
                    w["description_en"],
                    w["description_uz"],
                    json.dumps(w["topics"], ensure_ascii=False),
                    w["required_level"],
                    w["slug"],
                ),
            )
        for m in build_all_missions():
            conn.execute(
                """
                UPDATE levels SET
                    goal_ru = ?,
                    instructions_ru = ?,
                    allowed_commands_json = ?,
                    starter_code = ?,
                    solution_code = ?,
                    hints_json = ?,
                    grid_width = ?,
                    grid_height = ?,
                    start_x = ?,
                    start_y = ?,
                    start_dir = ?,
                    grid_json = ?,
                    xp_reward = ?,
                    coin_reward = ?
                WHERE slug = ?
                """,
                (
                    m["goal_ru"],
                    m["instructions_ru"],
                    m["allowed_commands_json"],
                    m["starter_code"],
                    m["solution_code"],
                    m["hints_json"],
                    m["grid_width"],
                    m["grid_height"],
                    m["start_x"],
                    m["start_y"],
                    m["start_dir"],
                    m["grid_json"],
                    m["xp_reward"],
                    m["coin_reward"],
                    m["slug"],
                ),
            )
        conn.execute(
            """
            INSERT INTO seed_meta (key, value, updated_at)
            VALUES ('catalog_version', ?, datetime('now'))
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
            """,
            (CATALOG_VERSION,),
        )

    # Remove leftover automated/fake test accounts from the live leaderboard database
    conn.execute(
        """
        DELETE FROM users
        WHERE username LIKE 'qstest%'
           OR username LIKE 'diag_%'
           OR username LIKE 'edverify_%'
           OR COALESCE(email, '') LIKE '%@codequest.local'
        """
    )

    # Re-sync player levels/ranks against the rebalanced XP curve & enforce sequential unlocks
    from app.services.progression import compute_level_from_xp, rank_for_level
    from app.services.world_graph import compute_world_mission_states

    profiles = conn.execute("SELECT user_id, xp, level, rank_title FROM user_profiles").fetchall()
    world_rows = conn.execute(
        "SELECT id, order_index FROM worlds WHERE is_published = 1 ORDER BY order_index ASC"
    ).fetchall()
    world_by_order = {w["order_index"]: w["id"] for w in world_rows}

    for prof in profiles:
        uid = prof["user_id"]
        new_lvl = compute_level_from_xp(prof["xp"])
        new_rank = rank_for_level(new_lvl)
        if new_lvl != prof["level"] or new_rank != prof["rank_title"]:
            conn.execute(
                "UPDATE user_profiles SET level = ?, rank_title = ? WHERE user_id = ?",
                (new_lvl, new_rank, uid),
            )

        # Re-lock worlds > 1 if previous world's boss was not defeated and 0 levels completed in that world
        for w in world_rows:
            if w["order_index"] <= 1:
                continue
            prev_wid = world_by_order.get(w["order_index"] - 1)
            prev_boss = conn.execute(
                "SELECT boss_defeated FROM user_world_progress WHERE user_id = ? AND world_id = ?",
                (uid, prev_wid),
            ).fetchone() if prev_wid else None
            if not (prev_boss and prev_boss["boss_defeated"]):
                completed_here = conn.execute(
                    """
                    SELECT COUNT(*) FROM user_level_progress ulp
                    JOIN levels l ON l.id = ulp.level_id
                    WHERE ulp.user_id = ? AND l.world_id = ? AND ulp.status = 'completed'
                    """,
                    (uid, w["id"]),
                ).fetchone()[0]
                if completed_here == 0:
                    conn.execute(
                        "UPDATE user_world_progress SET is_unlocked = 0 WHERE user_id = ? AND world_id = ?",
                        (uid, w["id"]),
                    )
                    conn.execute(
                        """
                        UPDATE user_level_progress SET status = 'locked'
                        WHERE user_id = ? AND status = 'unlocked'
                          AND level_id IN (SELECT id FROM levels WHERE world_id = ?)
                        """,
                        (uid, w["id"]),
                    )

        # Enforce strict sequential unlocked status inside each unlocked world
        for w in world_rows:
            uwp = conn.execute(
                "SELECT is_unlocked FROM user_world_progress WHERE user_id = ? AND world_id = ?",
                (uid, w["id"]),
            ).fetchone()
            w_unlocked = bool(uwp and uwp["is_unlocked"]) or w["order_index"] == 1
            lvls = conn.execute(
                "SELECT id, order_index, is_boss FROM levels WHERE world_id = ? AND is_published = 1 ORDER BY order_index ASC",
                (w["id"],),
            ).fetchall()
            prog_rows = conn.execute(
                """
                SELECT l.order_index, ulp.status
                FROM user_level_progress ulp
                JOIN levels l ON l.id = ulp.level_id
                WHERE ulp.user_id = ? AND l.world_id = ?
                """,
                (uid, w["id"]),
            ).fetchall()
            prog_map = {r["order_index"]: {"status": r["status"]} for r in prog_rows}
            seq_state = compute_world_mission_states(w["order_index"], lvls, prog_map, set(), w_unlocked)
            for l in lvls:
                expected = seq_state["status_by_order"].get(l["order_index"], "locked")
                if expected == "unlocked":
                    conn.execute(
                        """
                        INSERT INTO user_level_progress (user_id, level_id, status)
                        VALUES (?, ?, 'unlocked')
                        ON CONFLICT(user_id, level_id) DO UPDATE SET
                            status = CASE WHEN status = 'locked' THEN 'unlocked' ELSE status END
                        """,
                        (uid, l["id"]),
                    )
                elif expected == "locked":
                    conn.execute(
                        """
                        UPDATE user_level_progress SET status = 'locked'
                        WHERE user_id = ? AND level_id = ? AND status = 'unlocked'
                        """,
                        (uid, l["id"]),
                    )

    conn.commit()


def init_user_state(conn: sqlite3.Connection, user_id: int, username: str) -> None:
    """Create profile, settings, starter robot skin, World 1 unlock, and welcome notification."""
    conn.execute(
        """
        INSERT INTO user_profiles (
            user_id, display_name, bio, xp, level, rank_title, byte_coins,
            streak_days, last_practice_date, onboarding_completed
        ) VALUES (?, ?, '', 0, 1, 'Rookie', 0, 0, NULL, 0)
        """,
        (user_id, username),
    )
    conn.execute(
        """
        INSERT INTO user_settings (user_id, theme, language)
        VALUES (?, 'dark', 'ru')
        """,
        (user_id,),
    )
    starter_skin = conn.execute(
        "SELECT id FROM robot_skins WHERE is_starter = 1 ORDER BY id ASC LIMIT 1"
    ).fetchone()
    if starter_skin:
        conn.execute(
            "INSERT INTO user_inventory (user_id, skin_id, acquired_via) VALUES (?, ?, 'starter')",
            (user_id, starter_skin["id"]),
        )
        conn.execute(
            """
            INSERT INTO user_equipped_items (user_id, skin_id, glow_color, accessory_visor, accessory_crest, trail_effect)
            VALUES (?, ?, '#22D3EE', 'standard', 'none', 'pulse')
            """,
            (user_id, starter_skin["id"]),
        )

    first_world = conn.execute("SELECT id FROM worlds WHERE order_index = 1").fetchone()
    if first_world:
        conn.execute(
            """
            INSERT OR IGNORE INTO user_world_progress (user_id, world_id, is_unlocked, unlocked_at)
            VALUES (?, ?, 1, datetime('now'))
            """,
            (user_id, first_world["id"]),
        )
        first_level = conn.execute(
            "SELECT id FROM levels WHERE world_id = ? AND order_index = 1",
            (first_world["id"],),
        ).fetchone()
        if first_level:
            conn.execute(
                """
                INSERT OR IGNORE INTO user_level_progress (user_id, level_id, status)
                VALUES (?, ?, 'unlocked')
                """,
                (user_id, first_level["id"]),
            )

    conn.execute(
        """
        INSERT INTO notifications (user_id, notif_type, title, message)
        VALUES (?, 'welcome', 'Добро пожаловать в CODEQUEST!', 'Ваш стартовый робот Neon Rookie готов. Проходите миссии по порядку и зарабатывайте XP и ByteCoins!')
        """,
        (user_id,),
    )
    conn.execute(
        """
        INSERT INTO activity_log (user_id, event_type, title, details, xp_delta, coin_delta)
        VALUES (?, 'register', 'Создание аккаунта', 'Активирован стартовый робот Neon Rookie', 0, 0)
        """,
        (user_id,),
    )
