"""In-game notifications center routes."""

from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.core.deps import get_db, require_user

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("")
def list_notifications(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    rows = conn.execute(
        "SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40",
        (user["id"],),
    ).fetchall()
    unread = conn.execute(
        "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0",
        (user["id"],),
    ).fetchone()[0]
    return {
        "notifications": [dict(r) for r in rows],
        "unread_count": unread,
    }


@router.patch("/read-all")
def mark_all_read(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, bool]:
    conn.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (user["id"],))
    return {"ok": True}


@router.patch("/{notification_id}/read")
def mark_read(
    notification_id: int,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, bool]:
    cur = conn.execute(
        "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?",
        (notification_id, user["id"]),
    )
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Уведомление не найдено.")
    return {"ok": True}


@router.delete("/{notification_id}")
def delete_notification(
    notification_id: int,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, bool]:
    cur = conn.execute(
        "DELETE FROM notifications WHERE id = ? AND user_id = ?",
        (notification_id, user["id"]),
    )
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Уведомление не найдено.")
    return {"ok": True}
