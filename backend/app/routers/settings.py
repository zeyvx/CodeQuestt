"""User Settings, Password Change, and Account Deletion routes."""

from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from app.core.deps import get_db, require_user
from app.core.security import clear_session_cookie, hash_password, verify_password
from app.schemas.api import ChangePasswordRequest, DeleteAccountRequest, SettingsUpdateRequest

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("")
def get_settings(
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM user_settings WHERE user_id = ?", (user["id"],)).fetchone()
    return {"settings": dict(row) if row else {}}


@router.patch("")
def update_settings(
    payload: SettingsUpdateRequest,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, Any]:
    updates = []
    values: list[Any] = []
    data = payload.model_dump(exclude_none=True)
    for k, v in data.items():
        updates.append(f"{k} = ?")
        values.append(int(v) if isinstance(v, bool) else v)

    if updates:
        updates.append("updated_at = datetime('now')")
        values.append(user["id"])
        conn.execute(f"UPDATE user_settings SET {', '.join(updates)} WHERE user_id = ?", tuple(values))

    row = conn.execute("SELECT * FROM user_settings WHERE user_id = ?", (user["id"],)).fetchone()
    return {"settings": dict(row)}


@router.post("/password")
def change_password(
    payload: ChangePasswordRequest,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, bool]:
    row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (user["id"],)).fetchone()
    if not row or not verify_password(payload.current_password, row["password_hash"]):
        raise HTTPException(status_code=400, detail="Текущий пароль указан неверно.")
    conn.execute(
        "UPDATE users SET password_hash = ? WHERE id = ?",
        (hash_password(payload.new_password), user["id"]),
    )
    current_session_id = user.get("session_id")
    if current_session_id is not None:
        conn.execute(
            "DELETE FROM user_sessions WHERE user_id = ? AND id != ?",
            (user["id"], current_session_id),
        )
    else:
        conn.execute("DELETE FROM user_sessions WHERE user_id = ?", (user["id"],))
    return {"ok": True}


@router.delete("/account")
def delete_account(
    payload: DeleteAccountRequest,
    request: Request,
    response: Response,
    user: dict[str, Any] = Depends(require_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, bool]:
    row = conn.execute("SELECT password_hash, role FROM users WHERE id = ?", (user["id"],)).fetchone()
    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(status_code=400, detail="Неверный пароль для подтверждения удаления.")
    if row["role"] == "admin":
        admin_cnt = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'admin'").fetchone()[0]
        if admin_cnt <= 1:
            raise HTTPException(status_code=400, detail="Нельзя удалить единственного администратора.")
    conn.execute("DELETE FROM users WHERE id = ?", (user["id"],))
    clear_session_cookie(request, response)
    return {"ok": True}
