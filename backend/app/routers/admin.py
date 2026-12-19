"""Role-protected Administrative Panel routes with audit logging."""

from __future__ import annotations

import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.deps import get_db, require_admin
from app.game_engine.executor import evaluate_mission_run
from app.schemas.api import (
    AdminLevelCreateRequest,
    AdminLevelUpdateRequest,
    AdminSkinCreateRequest,
    AdminSkinUpdateRequest,
    AdminUserUpdateRequest,
    AdminWorldCreateRequest,
    AdminWorldUpdateRequest,
)

router = APIRouter(prefix="/api/admin", tags=["Admin"])


def _audit(conn: sqlite3.Connection, admin_id: int, action: str, target_type: str, target_id: Any, details: dict[str, Any]) -> None:
    conn.execute(
        """
        INSERT INTO admin_audit_log (admin_user_id, action, target_type, target_id, details_json)
        VALUES (?, ?, ?, ?, ?)
        """,
        (admin_id, action, target_type, str(target_id), json.dumps(details, ensure_ascii=False)),
    )


@router.get("/users")
def admin_list_users(
    search: str = Query(default=""),
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    q = f"%{search.strip()}%"
    rows = conn.execute(
        """
        SELECT u.id, u.username, u.email, u.role, u.is_blocked, u.created_at, u.last_login_at,
               up.level, up.xp, up.byte_coins, up.rank_title, up.total_attempts,
               (SELECT COUNT(*) FROM user_level_progress ulp WHERE ulp.user_id = u.id AND ulp.status = 'completed') AS completed_missions
        FROM users u
        LEFT JOIN user_profiles up ON up.user_id = u.id
        WHERE u.username LIKE ? OR COALESCE(u.email, '') LIKE ?
        ORDER BY u.id DESC
        LIMIT 100
        """,
        (q, q),
    ).fetchall()
    return {"users": [dict(r) for r in rows]}


@router.patch("/users/{user_id}")
def admin_update_user(
    user_id: int,
    payload: AdminUserUpdateRequest,
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    target = conn.execute("SELECT id, username, role FROM users WHERE id = ?", (user_id,)).fetchone()
    if not target:
        raise HTTPException(status_code=404, detail="Пользователь не найден.")
    if target["id"] == admin["id"]:
        raise HTTPException(status_code=400, detail="Нельзя заблокировать самого себя.")

    conn.execute("UPDATE users SET is_blocked = ? WHERE id = ?", (1 if payload.is_blocked else 0, user_id))
    if payload.is_blocked:
        conn.execute("DELETE FROM user_sessions WHERE user_id = ?", (user_id,))
    _audit(conn, admin["id"], "block_user" if payload.is_blocked else "unblock_user", "user", user_id, {"username": target["username"]})
    return {"ok": True, "user_id": user_id, "is_blocked": payload.is_blocked}


@router.get("/worlds")
def admin_list_worlds(
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    rows = conn.execute("SELECT * FROM worlds ORDER BY order_index ASC").fetchall()
    return {"worlds": [dict(r) for r in rows]}


@router.post("/worlds")
def admin_create_world(
    payload: AdminWorldCreateRequest,
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    cur = conn.execute(
        """
        INSERT INTO worlds (
            slug, order_index, title_ru, title_en, title_uz, subtitle_ru,
            description_ru, description_en, description_uz,
            topics_json, required_level, theme_color, cover_key, is_published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, 'world-custom', ?)
        """,
        (
            payload.slug, payload.order_index, payload.title_ru, payload.title_en, payload.title_uz,
            payload.subtitle_ru, payload.description_ru, payload.description_en or payload.description_ru,
            payload.description_uz or payload.description_ru, payload.required_level, payload.theme_color,
            1 if payload.is_published else 0,
        ),
    )
    _audit(conn, admin["id"], "create_world", "world", cur.lastrowid, {"slug": payload.slug})
    return {"world_id": cur.lastrowid}


@router.patch("/worlds/{world_id}")
def admin_update_world(
    world_id: int,
    payload: AdminWorldUpdateRequest,
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    data = payload.model_dump(exclude_none=True)
    if not data:
        return {"ok": True}
    fields = []
    vals: list[Any] = []
    for k, v in data.items():
        fields.append(f"{k} = ?")
        vals.append(int(v) if isinstance(v, bool) else v)
    vals.append(world_id)
    cur = conn.execute(f"UPDATE worlds SET {', '.join(fields)} WHERE id = ?", tuple(vals))
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Мир не найден.")
    _audit(conn, admin["id"], "update_world", "world", world_id, data)
    return {"ok": True}


@router.get("/levels")
def admin_list_levels(
    world_id: int | None = Query(default=None),
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    if world_id:
        rows = conn.execute("SELECT * FROM levels WHERE world_id = ? ORDER BY order_index ASC", (world_id,)).fetchall()
    else:
        rows = conn.execute("SELECT * FROM levels ORDER BY world_id ASC, order_index ASC").fetchall()
    return {"levels": [dict(r) for r in rows]}


@router.post("/levels")
def admin_create_level(
    payload: AdminLevelCreateRequest,
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    rows = payload.grid_rows
    if not rows or len(rows) < 3 or len(rows[0]) < 3:
        raise HTTPException(status_code=400, detail="Минимальный размер карты — 3x3.")
    grid_h = len(rows)
    grid_w = len(rows[0])
    if grid_h > 12 or grid_w > 12:
        raise HTTPException(status_code=400, detail="Максимальный размер карты — 12x12.")
    if any(len(r) != grid_w for r in rows):
        raise HTTPException(status_code=400, detail="Все строки карты должны иметь одинаковую длину.")
    if not (0 <= payload.start_x < grid_w and 0 <= payload.start_y < grid_h):
        raise HTTPException(status_code=400, detail="Стартовые координаты выходят за пределы карты.")
    if rows[payload.start_y][payload.start_x] == "#":
        raise HTTPException(status_code=400, detail="Стартовая позиция не может находиться на стене (#).")
    cur = conn.execute(
        """
        INSERT INTO levels (
            world_id, order_index, is_boss, slug, title_ru, title_en, title_uz,
            story_ru, goal_ru, instructions_ru, task_type, concept_tag,
            allowed_commands_json, starter_code, solution_code,
            grid_width, grid_height, start_x, start_y, start_dir, grid_json,
            xp_reward, coin_reward, par_commands, hints_json, is_published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            payload.world_id, payload.order_index, 1 if payload.is_boss else 0, payload.slug,
            payload.title_ru, payload.title_en, payload.title_en,
            payload.story_ru, payload.goal_ru, payload.instructions_ru,
            payload.task_type, payload.concept_tag,
            json.dumps(payload.allowed_commands, ensure_ascii=False),
            payload.starter_code, payload.solution_code,
            grid_w, grid_h,
            payload.start_x, payload.start_y, payload.start_dir,
            json.dumps(rows),
            payload.xp_reward, payload.coin_reward, payload.par_commands,
            json.dumps(payload.hints, ensure_ascii=False),
            1 if payload.is_published else 0,
        ),
    )
    level_id = cur.lastrowid
    conn.execute(
        "INSERT INTO level_tests (level_id, test_order, name, initial_env_json, expected_goal_json) VALUES (?, 1, 'Основной тест', '{}', '{}')",
        (level_id,),
    )
    _audit(conn, admin["id"], "create_level", "level", level_id, {"slug": payload.slug})
    return {"level_id": level_id}


@router.patch("/levels/{level_id}")
def admin_update_level(
    level_id: int,
    payload: AdminLevelUpdateRequest,
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    data = payload.model_dump(exclude_none=True)
    if not data:
        return {"ok": True}
    fields = []
    vals: list[Any] = []
    for k, v in data.items():
        fields.append(f"{k} = ?")
        vals.append(int(v) if isinstance(v, bool) else v)
    vals.append(level_id)
    cur = conn.execute(f"UPDATE levels SET {', '.join(fields)} WHERE id = ?", tuple(vals))
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Миссия не найдена.")
    _audit(conn, admin["id"], "update_level", "level", level_id, data)
    return {"ok": True}


@router.post("/levels/{level_id}/test")
def admin_verify_level(
    level_id: int,
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    lvl = conn.execute("SELECT * FROM levels WHERE id = ?", (level_id,)).fetchone()
    if not lvl:
        raise HTTPException(status_code=404, detail="Миссия не найдена.")
    tests = [dict(t) for t in conn.execute("SELECT * FROM level_tests WHERE level_id = ?", (level_id,)).fetchall()]
    res = evaluate_mission_run(dict(lvl), tests, lvl["solution_code"])
    return {"verified": res["success"], "result": res}


@router.get("/skins")
def admin_list_skins(
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    rows = conn.execute("SELECT * FROM robot_skins ORDER BY id ASC").fetchall()
    return {"skins": [dict(r) for r in rows]}


@router.post("/skins")
def admin_create_skin(
    payload: AdminSkinCreateRequest,
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    cur = conn.execute(
        """
        INSERT INTO robot_skins (
            slug, name, description_ru, description_en, description_uz,
            rarity, price, required_level, primary_color, secondary_color, accent_color,
            visor_style, chassis_shape, is_available
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            payload.slug, payload.name, payload.description_ru, payload.description_ru, payload.description_ru,
            payload.rarity, payload.price, payload.required_level,
            payload.primary_color, payload.secondary_color, payload.accent_color,
            payload.visor_style, payload.chassis_shape, 1 if payload.is_available else 0,
        ),
    )
    _audit(conn, admin["id"], "create_skin", "skin", cur.lastrowid, {"slug": payload.slug})
    return {"skin_id": cur.lastrowid}


@router.patch("/skins/{skin_id}")
def admin_update_skin(
    skin_id: int,
    payload: AdminSkinUpdateRequest,
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    data = payload.model_dump(exclude_none=True)
    if not data:
        return {"ok": True}
    fields = []
    vals: list[Any] = []
    for k, v in data.items():
        fields.append(f"{k} = ?")
        vals.append(int(v) if isinstance(v, bool) else v)
    vals.append(skin_id)
    cur = conn.execute(f"UPDATE robot_skins SET {', '.join(fields)} WHERE id = ?", tuple(vals))
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Скин не найден.")
    _audit(conn, admin["id"], "update_skin", "skin", skin_id, data)
    return {"ok": True}


@router.get("/analytics")
def admin_analytics(
    admin: dict[str, Any] = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    total_users = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    active_users = conn.execute("SELECT COUNT(*) FROM users WHERE last_login_at >= datetime('now', '-7 days')").fetchone()[0]
    completed_runs = conn.execute("SELECT COUNT(*) FROM user_level_progress WHERE status = 'completed'").fetchone()[0]
    total_attempts = conn.execute("SELECT COALESCE(SUM(total_attempts), 0) FROM user_profiles").fetchone()[0]
    hints_used_total = conn.execute("SELECT COALESCE(SUM(hints_used), 0) FROM user_level_progress").fetchone()[0]

    popular_worlds = [
        dict(r)
        for r in conn.execute(
            """
            SELECT w.title_ru, COUNT(ulp.id) AS completions
            FROM worlds w
            LEFT JOIN levels l ON l.world_id = w.id
            LEFT JOIN user_level_progress ulp ON ulp.level_id = l.id AND ulp.status = 'completed'
            GROUP BY w.id
            ORDER BY completions DESC, w.order_index ASC
            LIMIT 5
            """
        ).fetchall()
    ]
    hardest_levels = [
        dict(r)
        for r in conn.execute(
            """
            SELECT l.slug, l.title_ru, COALESCE(SUM(ulp.attempts), 0) AS total_attempts,
                   COALESCE(SUM(ulp.hints_used), 0) AS total_hints
            FROM levels l
            LEFT JOIN user_level_progress ulp ON ulp.level_id = l.id
            GROUP BY l.id
            ORDER BY total_attempts DESC
            LIMIT 5
            """
        ).fetchall()
    ]
    audit_logs = [
        dict(r)
        for r in conn.execute(
            """
            SELECT a.*, u.username AS admin_username
            FROM admin_audit_log a
            JOIN users u ON u.id = a.admin_user_id
            ORDER BY a.id DESC LIMIT 20
            """
        ).fetchall()
    ]

    return {
        "metrics": {
            "total_users": total_users,
            "active_users_7d": active_users,
            "completed_missions": completed_runs,
            "total_attempts": total_attempts,
            "hints_used_total": hints_used_total,
        },
        "popular_worlds": popular_worlds,
        "hardest_levels": hardest_levels,
        "audit_logs": audit_logs,
    }
