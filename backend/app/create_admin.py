"""CLI utility to create or promote an admin user safely."""

from __future__ import annotations

import argparse
import sys

from app.core.security import hash_password
from app.database import db_session, init_schema
from app.services.seed_service import init_user_state, seed_database


def main() -> None:
    parser = argparse.ArgumentParser(description="Создать или назначить администратора CODEQUEST")
    parser.add_argument("--username", required=True, help="Имя пользователя (латиница/цифры/_)")
    parser.add_argument("--password", required=True, help="Пароль администратора (минимум 8 символов)")
    args = parser.parse_args()

    if len(args.password) < 8:
        print("Ошибка: пароль должен содержать минимум 8 символов.", file=sys.stderr)
        sys.exit(1)

    with db_session() as conn:
        init_schema(conn)
        seed_database(conn)
        existing = conn.execute("SELECT id FROM users WHERE username = ?", (args.username,)).fetchone()
        if existing:
            conn.execute(
                "UPDATE users SET role = 'admin', password_hash = ? WHERE id = ?",
                (hash_password(args.password), existing["id"]),
            )
            print(f"Пользователь '{args.username}' обновлён до роли admin.")
        else:
            cur = conn.execute(
                "INSERT INTO users (username, password_hash, role) VALUES (?, ?, 'admin')",
                (args.username, hash_password(args.password)),
            )
            init_user_state(conn, cur.lastrowid, args.username)
            print(f"Администратор '{args.username}' успешно создан.")


if __name__ == "__main__":
    main()
