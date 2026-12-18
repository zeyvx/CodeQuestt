"""Inventory and Robot Customization routes."""

from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.core.deps import get_db, require_user
from app.schemas.api import EquipRequest
from app.services.progression import evaluate_achievements

router = APIRouter(prefix="/api/inventory", tags=["Inventory"])

COSMETIC_UNLOCKS = {
    "glow_colors": [
        {"value": "#22D3EE", "label": "Cyber Cyan", "required_level": 1},
        {"value": "#6D7CFF", "label": "Indigo Core", "required_level": 1},
        {"value": "#36D399", "label": "Emerald Pulse", "required_level": 2},
        {"value": "#A855F7", "label": "Violet Neon", "required_level": 4},
        {"value": "#FBBF24", "label": "Solar Gold", "required_level": 7},
        {"value": "#F87171", "label": "Crimson Flux", "required_level": 10},
        {"value": "#F472B6", "label": "Sakura Beam", "required_level": 14},
    ],
    "visors": [
        {"value": "standard", "label": "Standard Optics", "required_level": 1},
        {"value": "tactical", "label": "Tactical HUD", "required_level": 3},
        {"value": "cyber", "label": "Cyber Slit", "required_level": 6},
        {"value": "holo", "label": "Holo Prism", "required_level": 12},
    ],
    "crests": [
        {"value": "none", "label": "Без модуля", "required_level": 1},
        {"value": "antenna", "label": "Relay Antenna", "required_level": 2},
        {"value": "wings", "label": "Aero Fins", "required_level": 5},
        {"value": "crown", "label": "Data Crown", "required_level": 10},
        {"value": "halo", "label": "Nexus Halo", "required_level": 18},
    ],
    "trails": [
        {"value": "pulse", "label": "Cyan Pulse", "required_level": 1},
        {"value": "spark", "label": "Arc Sparks", "required_level": 4},
        {"value": "matrix", "label": "Binary Stream", "required_level": 8},
        {"value": "plasma", "label": "Plasma Wake", "required_level": 15},
    ],
}


@router.get("")
def get_inventory(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    profile = conn.execute("SELECT level FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
    player_level = profile["level"] if profile else 1

    items = [
        dict(r)
        for r in conn.execute(
            """
            SELECT rs.*, ui.acquired_via, ui.acquired_at, ui.is_favorite
            FROM user_inventory ui
            JOIN robot_skins rs ON rs.id = ui.skin_id
            WHERE ui.user_id = ?
            ORDER BY ui.acquired_at DESC, rs.id ASC
            """,
            (user["id"],),
        ).fetchall()
    ]
    equipped = conn.execute(
        """
        SELECT e.*, rs.slug AS skin_slug, rs.name AS skin_name, rs.rarity AS skin_rarity,
               rs.primary_color, rs.secondary_color, rs.accent_color, rs.visor_style, rs.chassis_shape
        FROM user_equipped_items e
        JOIN robot_skins rs ON rs.id = e.skin_id
        WHERE e.user_id = ?
        """,
        (user["id"],),
    ).fetchone()

    unlocks = {}
    for cat, opts in COSMETIC_UNLOCKS.items():
        unlocks[cat] = [{**o, "unlocked": player_level >= o["required_level"]} for o in opts]

    return {
        "items": items,
        "equipped": dict(equipped) if equipped else None,
        "cosmetics": unlocks,
        "player_level": player_level,
    }


@router.post("/equip")
def equip_item(
    payload: EquipRequest,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    profile = conn.execute("SELECT level FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
    player_level = profile["level"] if profile else 1

    current = conn.execute("SELECT * FROM user_equipped_items WHERE user_id = ?", (user["id"],)).fetchone()
    if not current:
        raise HTTPException(status_code=404, detail="Экипировка не инициализирована.")

    new_skin_id = current["skin_id"]
    if payload.skin_id is not None:
        owned = conn.execute(
            "SELECT 1 FROM user_inventory WHERE user_id = ? AND skin_id = ?",
            (user["id"], payload.skin_id),
        ).fetchone()
        if not owned:
            raise HTTPException(status_code=403, detail="Вы не можете надеть скин, которого нет в инвентаре.")
        new_skin_id = payload.skin_id

    def _validate_cosmetic(cat: str, value: str | None, fallback: str) -> str:
        if value is None:
            return fallback
        for opt in COSMETIC_UNLOCKS[cat]:
            if opt["value"] == value:
                if player_level < opt["required_level"]:
                    raise HTTPException(
                        status_code=403,
                        detail=f"Элемент '{opt['label']}' открывается на {opt['required_level']} уровне.",
                    )
                return value
        raise HTTPException(status_code=400, detail="Недопустимый параметр кастомизации.")

    glow = _validate_cosmetic("glow_colors", payload.glow_color, current["glow_color"])
    visor = _validate_cosmetic("visors", payload.accessory_visor, current["accessory_visor"])
    crest = _validate_cosmetic("crests", payload.accessory_crest, current["accessory_crest"])
    trail = _validate_cosmetic("trails", payload.trail_effect, current["trail_effect"])

    conn.execute(
        """
        UPDATE user_equipped_items
        SET skin_id = ?, glow_color = ?, accessory_visor = ?, accessory_crest = ?, trail_effect = ?, updated_at = datetime('now')
        WHERE user_id = ?
        """,
        (new_skin_id, glow, visor, crest, trail, user["id"]),
    )

    unlocked_achievements = evaluate_achievements(conn, user["id"])
    updated = conn.execute(
        """
        SELECT e.*, rs.slug AS skin_slug, rs.name AS skin_name, rs.rarity AS skin_rarity,
               rs.primary_color, rs.secondary_color, rs.accent_color, rs.visor_style, rs.chassis_shape
        FROM user_equipped_items e
        JOIN robot_skins rs ON rs.id = e.skin_id
        WHERE e.user_id = ?
        """,
        (user["id"],),
    ).fetchone()
    return {"equipped": dict(updated), "unlocked_achievements": unlocked_achievements}


@router.post("/unequip")
def unequip_to_starter(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    starter = conn.execute("SELECT id FROM robot_skins WHERE is_starter = 1 ORDER BY id ASC LIMIT 1").fetchone()
    if not starter:
        raise HTTPException(status_code=404, detail="Стартовый скин не найден.")
    conn.execute(
        """
        UPDATE user_equipped_items
        SET skin_id = ?, glow_color = '#22D3EE', accessory_visor = 'standard', accessory_crest = 'none', trail_effect = 'pulse', updated_at = datetime('now')
        WHERE user_id = ?
        """,
        (starter["id"], user["id"]),
    )
    return {"ok": True}
