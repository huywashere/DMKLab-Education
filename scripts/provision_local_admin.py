"""Create a local-only admin login for integration testing.

Credentials are written outside the repository and only when the account is new.
"""

import asyncio
import os
from pathlib import Path
import secrets

import asyncpg
import bcrypt


ROOT = Path(__file__).resolve().parents[1]
for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        key, value = line.split("=", 1)
        os.environ.setdefault(key, value)


async def main() -> None:
    connection = await asyncpg.connect(
        host=os.environ["DB_HOST"],
        port=int(os.environ["DB_PORT"]),
        database=os.environ["DB_NAME"],
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
    )
    try:
        existing = await connection.fetchval(
            "SELECT id FROM users WHERE username = $1", "local_admin"
        )
        if existing:
            print("Local admin already exists; credentials unchanged.")
            return

        password = secrets.token_urlsafe(24)
        hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
        await connection.execute(
            """INSERT INTO users (username, email, password_hash, full_name, role, is_active)
               VALUES ($1, $2, $3, $4, 'ADMIN', true)""",
            "local_admin", "local-admin@dmklab.local", hashed, "Local Admin",
        )

        credential_file = Path.home() / "dmklab-local-admin.txt"
        credential_file.write_text(
            f"Local DMKLab admin\nURL: http://127.0.0.1:3000/admin\n"
            f"Username: local_admin\nPassword: {password}\n",
            encoding="utf-8",
        )
        print(f"Created local admin. Credentials: {credential_file}")
    finally:
        await connection.close()


asyncio.run(main())
