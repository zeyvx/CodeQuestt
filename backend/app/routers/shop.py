"""Robot Shop routes with atomic SQL purchase transactions."""

from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.deps import get_db, get_optional_user, require_user
from app.schemas.api import FavoriteRequest, PurchaseRequest
from app.services.progression import add_activity, add_notification, evaluate_achievements

router = APIRouter(prefix="/api/shop", tags=["Shop"])


@router.get("")
def list_shop(
    rarity: str | None = Query(default=None),
    search: str | None = Query(default=None),
    sort: str = Query(default="level"),
    user: dict[str, Any] | None = Depends(get_optional_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    skins = conn.execute(
        "SELECT * FROM robot_skins WHERE is_available = 1 ORDER BY required_level ASC, price ASC, id ASC"
    ).fetchall()

    owned_map: dict[int, dict[str, Any]] = {}
    equipped_skin_id: int | None = None
    player_level = 1
    byte_coins = 0

    if user:
        prof = conn.execute("SELECT level, byte_coins FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
        if prof:
            player_level = prof["level"]
            byte_coins = prof["byte_coins"]
        for inv in conn.execute("SELECT skin_id, is_favorite, acquired_at FROM user_inventory WHERE user_id = ?", (user["id"],)).fetchall():
            owned_map[inv["skin_id"]] = dict(inv)
        eq = conn.execute("SELECT skin_id FROM user_equipped_items WHERE user_id = ?", (user["id"],)).fetchone()
        if eq:
            equipped_skin_id = eq["skin_id"]

    items = []
    for s in skins:
        if rarity and rarity != "all" and s["rarity"] != rarity:
            continue
        if search:
            q = search.strip().lower()
            hay = " ".join(
                (s["name"] or "", s["description_ru"] or "", s["description_en"] or "", s["description_uz"] or "")
            ).lower()
            if q not in hay:
                continue
        inv_info = owned_map.get(s["id"])
        items.append({
            **dict(s),
            "owned": inv_info is not None,
            "is_favorite": bool(inv_info["is_favorite"]) if inv_info else False,
            "equipped": equipped_skin_id == s["id"],
            "level_met": player_level >= s["required_level"],
            "can_afford": byte_coins >= s["price"],
        })

    rarity_rank = {"common": 1, "rare": 2, "epic": 3, "legendary": 4, "special": 5}
    if sort == "price_asc":
        items.sort(key=lambda x: x["price"])
    elif sort == "price_desc":
        items.sort(key=lambda x: -x["price"])
    elif sort == "rarity":
        items.sort(key=lambda x: (-rarity_rank.get(x["rarity"], 0), x["price"]))

    return {
        "skins": items,
        "player_level": player_level,
        "byte_coins": byte_coins,
    }


@router.get("/skins/{skin_id}")
def get_skin(
    skin_id: int,
    user: dict[str, Any] | None = Depends(get_optional_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    s = conn.execute("SELECT * FROM robot_skins WHERE id = ? AND is_available = 1", (skin_id,)).fetchone()
    if not s:
        raise HTTPException(status_code=404, detail="Скин не найден.")
    owned = False
    equipped = False
    if user:
        inv = conn.execute("SELECT 1 FROM user_inventory WHERE user_id = ? AND skin_id = ?", (user["id"], skin_id)).fetchone()
        owned = inv is not None
        eq = conn.execute("SELECT skin_id FROM user_equipped_items WHERE user_id = ?", (user["id"],)).fetchone()
        equipped = eq is not None and eq["skin_id"] == skin_id
    return {"skin": {**dict(s), "owned": owned, "equipped": equipped}}


@router.post("/purchase")
def purchase_skin(
    payload: PurchaseRequest,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    skin = conn.execute("SELECT * FROM robot_skins WHERE id = ? AND is_available = 1", (payload.skin_id,)).fetchone()
    if not skin:
        raise HTTPException(status_code=404, detail="Скин недоступен для покупки.")

    already = conn.execute(
        "SELECT 1 FROM user_inventory WHERE user_id = ? AND skin_id = ?",
        (user["id"], skin["id"]),
    ).fetchone()
    if already:
        raise HTTPException(status_code=409, detail="Этот скин уже находится в вашем инвентаре.")

    profile = conn.execute(
        "SELECT level, byte_coins FROM user_profiles WHERE user_id = ?",
        (user["id"],),
    ).fetchone()
    if not profile:
        raise HTTPException(status_code=404, detail="Профиль не найден.")

    if profile["level"] < skin["required_level"]:
        raise HTTPException(
            status_code=403,
            detail=f"Недостаточный уровень игрока: требуется уровень {skin['required_level']}.",
        )

    if profile["byte_coins"] < skin["price"]:
        raise HTTPException(
            status_code=400,
            detail=f"Недостаточно ByteCoins: нужно {skin['price']}, у вас {profile['byte_coins']}.",
        )

    # Atomic SQL deduction guarded by balance >= price
    cur = conn.execute(
        """
        UPDATE user_profiles
        SET byte_coins = byte_coins - ?, updated_at = datetime('now')
        WHERE user_id = ? AND byte_coins >= ?
        """,
        (skin["price"], user["id"], skin["price"]),
    )
    if cur.rowcount != 1:
        raise HTTPException(status_code=400, detail="Недостаточно ByteCoins для завершения транзакции.")

    new_balance = profile["byte_coins"] - skin["price"]
    conn.execute(
        """
        INSERT INTO coin_transactions (user_id, amount, balance_after, source_type, source_id, description, idempotency_key)
        VALUES (?, ?, ?, 'shop_purchase', ?, ?, ?)
        """,
        (
            user["id"],
            -skin["price"],
            new_balance,
            str(skin["id"]),
            f"Покупка скина {skin['name']}",
            f"purchase-{user['id']}-{skin['id']}",
        ),
    )
    conn.execute(
        "INSERT INTO user_inventory (user_id, skin_id, acquired_via) VALUES (?, ?, 'shop')",
        (user["id"], skin["id"]),
    )
    add_notification(
        conn,
        user["id"],
        "purchase",
        f"Куплен скин: {skin['name']}",
        f"Скин «{skin['name']}» добавлен в ваш инвентарь.",
    )
    add_activity(
        conn,
        user["id"],
        "purchase",
        f"Покупка скина «{skin['name']}»",
        f"Редкость: {skin['rarity']}",
        0,
        -skin["price"],
    )
    unlocked_achievements = evaluate_achievements(conn, user["id"])
    updated_prof = conn.execute("SELECT byte_coins FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()

    return {
        "purchased": dict(skin),
        "byte_coins": updated_prof["byte_coins"],
        "unlocked_achievements": unlocked_achievements,
    }


@router.post("/favorite")
def toggle_favorite(
    payload: FavoriteRequest,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    inv = conn.execute(
        "SELECT id FROM user_inventory WHERE user_id = ? AND skin_id = ?",
        (user["id"], payload.skin_id),
    ).fetchone()
    if not inv:
        raise HTTPException(status_code=404, detail="Скин отсутствует в вашем инвентаре.")
    conn.execute(
        "UPDATE user_inventory SET is_favorite = ? WHERE id = ?",
        (1 if payload.is_favorite else 0, inv["id"]),
    )
    return {"ok": True, "skin_id": payload.skin_id, "is_favorite": payload.is_favorite}


@router.get("/history")
def purchase_history(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    rows = conn.execute(
        """
        SELECT ct.*, rs.name AS skin_name, rs.rarity
        FROM coin_transactions ct
        LEFT JOIN robot_skins rs ON rs.id = CAST(ct.source_id AS INTEGER)
        WHERE ct.user_id = ? AND ct.source_type = 'shop_purchase'
        ORDER BY ct.id DESC
        LIMIT 50
        """,
        (user["id"],),
    ).fetchall()
    return {"history": [dict(r) for r in rows]}
