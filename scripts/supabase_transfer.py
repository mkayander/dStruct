"""Authenticated application-data archives. Never execute SQL from an archive."""

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import zlib

import psycopg
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = Path(__file__).resolve().parents[1]
DDL = (ROOT / "scripts/db/application.sql").read_text(encoding="utf-8")
TABLES = (
    "LeetCodeUser",
    "User",
    "Account",
    "Session",
    "VerificationToken",
    "Problem",
    "PlaygroundProject",
    "PlaygroundTestCase",
    "PlaygroundSolution",
)
ENUMS = ("CodeLanguage", "ProjectCategory", "ProjectDifficulty")
SEQUENCE = '"Problem_id_seq"'
MAGIC = b"dStruct-pg-v1"
LIMIT = 400_000_000


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def connect(service):
    require(re.fullmatch(r"[a-zA-Z0-9_-]+", service), "Expected libpq service name")
    return psycopg.connect(
        service=service,
        sslmode="verify-full",
        connect_timeout=10,
        prepare_threshold=None,
    )


def setup(conn, readonly=True):
    conn.execute(
        "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ"
        + (", READ ONLY" if readonly else "")
    )
    conn.execute("SET LOCAL search_path = public")
    conn.execute("SET LOCAL TIME ZONE 'UTC'")
    conn.execute("SET LOCAL datestyle = 'ISO, YMD'")
    conn.execute("SET LOCAL lock_timeout = '5s'")
    conn.execute("SET LOCAL row_security = off")
    require(conn.info.server_version >= 160000, "PostgreSQL 16 or newer required")


def relations(conn):
    return dict(conn.execute("""
        SELECT relname, relkind FROM pg_class
        WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p','S','v','m','f')
        AND NOT EXISTS (SELECT FROM pg_depend WHERE classid='pg_class'::regclass
                         AND objid=pg_class.oid AND deptype='e')
    """).fetchall())


def check_target(conn, size=0):
    require(not relations(conn), "Target public schema is populated")
    require(
        not conn.execute(
            """
        SELECT FROM pg_type WHERE typnamespace='public'::regnamespace
        AND typname=ANY(%s)""",
            (list(ENUMS),),
        ).fetchone(),
        "Conflicting target types",
    )
    role = conn.execute("""
        SELECT rolcanlogin AND NOT (rolsuper OR rolbypassrls OR rolcreaterole OR
        rolcreatedb OR rolreplication OR has_schema_privilege(oid,'public','CREATE')
        OR EXISTS(SELECT FROM pg_auth_members WHERE member=pg_roles.oid))
        FROM pg_roles WHERE rolname='dstruct_app'""").fetchone()
    require(role and role[0], "Restricted dstruct_app role required")
    used = conn.execute("SELECT pg_database_size(current_database())").fetchone()[0]
    require(used + size < LIMIT, "Less than 20 percent capacity reserve")
    return used


def schema(conn):
    expected = {name: "r" for name in TABLES} | {"Problem_id_seq": "S"}
    require(relations(conn) == expected, "Unexpected source relations")
    require(
        not conn.execute(
            """
        SELECT FROM pg_trigger JOIN pg_class ON tgrelid=pg_class.oid
        WHERE relnamespace='public'::regnamespace AND NOT tgisinternal
        AND relname=ANY(%s)""",
            (list(TABLES),),
        ).fetchone(),
        "Custom trigger requires review",
    )
    queries = {
        "columns": """SELECT table_name,column_name,udt_name,is_nullable,column_default,
            datetime_precision FROM information_schema.columns
            WHERE table_schema='public' AND table_name=ANY(%s) ORDER BY 1,2""",
        "indexes": """SELECT indexdef FROM pg_indexes JOIN pg_index ON
            indexrelid=to_regclass(format('public.%%I',indexname))
            WHERE schemaname='public' AND tablename=ANY(%s) AND indisvalid AND indisready
            ORDER BY indexname""",
        "constraints": """SELECT conname,pg_get_constraintdef(pg_constraint.oid),convalidated
            FROM pg_constraint JOIN pg_class ON conrelid=pg_class.oid
            WHERE relnamespace='public'::regnamespace AND relname=ANY(%s)
            AND contype IN ('p','f','u','c','x') ORDER BY 1""",
        "enums": """SELECT typname,enumlabel FROM pg_enum JOIN pg_type ON enumtypid=pg_type.oid
            WHERE typnamespace='public'::regnamespace AND typname=ANY(%s)
            ORDER BY typname,enumsortorder""",
    }
    result = {
        key: conn.execute(
            query, (list(ENUMS if key == "enums" else TABLES),)
        ).fetchall()
        for key, query in queries.items()
    }
    # Different clusters can use different default collations. COPY order must
    # remain identical across hosts. Keep enum labels in declared position order.
    for section in ("columns", "indexes", "constraints"):
        result[section].sort()
    result["enums"].sort(key=lambda row: row[0])
    for column in ("category", "difficulty", "createdAt", "title"):
        require(
            any(
                f"PlaygroundProject_{column}_idx" in row[0] for row in result["indexes"]
            ),
            "Missing browse index, review scripts/db/browse-indexes.sql",
        )
    return json.loads(json.dumps(result))


def audit_access(conn):
    for table in TABLES:
        relation = f'public."{table}"'
        flags = conn.execute(
            """
          SELECT relrowsecurity, pg_get_userbyid(relowner) <> 'dstruct_app',
            has_table_privilege('dstruct_app',oid,'SELECT') AND
            has_table_privilege('dstruct_app',oid,'INSERT') AND
            has_table_privilege('dstruct_app',oid,'UPDATE') AND
            has_table_privilege('dstruct_app',oid,'DELETE') AND
            NOT has_table_privilege('dstruct_app',oid,'TRUNCATE')
          FROM pg_class WHERE oid=%s::regclass""",
            (relation,),
        ).fetchone()
        require(all(flags), "Unsafe ownership, grants or row security")
        require(
            not conn.execute(
                """
          SELECT FROM pg_roles WHERE rolname IN ('anon','authenticated')
          AND has_any_column_privilege(oid,%s::regclass,'SELECT,INSERT,UPDATE,REFERENCES')
          """,
                (relation,),
            ).fetchone(),
            "Unexpected API role access",
        )
        policies = conn.execute(
            """
          SELECT policyname,roles::text,cmd,qual,with_check FROM pg_policies
          WHERE schemaname='public' AND tablename=%s""",
            (table,),
        ).fetchall()
        require(
            policies == [("dstruct_runtime", "{dstruct_app}", "ALL", "true", "true")],
            "Unexpected RLS policies",
        )


def snapshot(conn, secured=False):
    definitions = schema(conn)
    if secured:
        audit_access(conn)
    else:
        require(
            not conn.execute(
                """
            SELECT FROM pg_class WHERE relnamespace='public'::regnamespace
            AND relname=ANY(%s) AND relrowsecurity""",
                (list(TABLES),),
            ).fetchone(),
            "Use secured mode for an existing Supabase source",
        )
    size = conn.execute(
        """SELECT sum(pg_total_relation_size(oid)) FROM pg_class
        WHERE relnamespace='public'::regnamespace AND relname=ANY(%s)""",
        (list(TABLES),),
    ).fetchone()[0]
    require(int(size) < LIMIT, "Source exceeds conservative size limit")
    result = {"schema": definitions, "bytes": int(size), "tables": {}}
    for table in TABLES:
        columns = [row[1] for row in definitions["columns"] if row[0] == table]
        require(
            all(re.fullmatch(r"[A-Za-z_]+", col) for col in columns), "Unknown column"
        )
        fields = ",".join(f'"{col}"' for col in columns)
        key = {"VerificationToken": "token", "LeetCodeUser": "username"}.get(
            table, "id"
        )
        order = f'"{key}"' + ("" if table == "Problem" else ' COLLATE "C"')
        statement = f'COPY (SELECT {fields} FROM "{table}" ORDER BY {order}) TO STDOUT'
        with conn.cursor().copy(statement) as stream:
            data = b"".join(stream)
        result["tables"][table] = {
            "rows": data.count(b"\n"),
            "digest": hashlib.sha256(data).hexdigest(),
            "data": base64.b64encode(data).decode("ascii"),
        }
    result["sequence"] = list(
        conn.execute(f"SELECT last_value,is_called FROM {SEQUENCE}").fetchone()
    )
    return result


def verify(conn, archive):
    other = snapshot(conn, secured=True)
    for field in ("schema", "sequence", "tables"):
        require(archive[field] == other[field], f"Target {field} mismatch")


def restore(conn, archive):
    check_target(conn, archive["bytes"])
    conn.execute(DDL)
    require(
        schema(conn) == archive["schema"], "Source schema differs from reviewed DDL"
    )
    conn.execute("GRANT USAGE ON SCHEMA public TO dstruct_app")
    for table in TABLES:
        fields = ",".join(
            f'"{row[1]}"' for row in archive["schema"]["columns"] if row[0] == table
        )
        with conn.cursor().copy(f'COPY "{table}" ({fields}) FROM STDIN') as stream:
            stream.write(
                base64.b64decode(archive["tables"][table]["data"], validate=True)
            )
        conn.execute(
            f'REVOKE ALL ON "{table}" FROM PUBLIC, anon, authenticated, service_role'
        )
        conn.execute(
            f'GRANT SELECT, INSERT, UPDATE, DELETE ON "{table}" TO dstruct_app'
        )
        conn.execute(f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY')
        conn.execute(
            f'CREATE POLICY dstruct_runtime ON "{table}" TO dstruct_app USING (true) WITH CHECK (true)'
        )
    conn.execute(
        f"REVOKE ALL ON SEQUENCE {SEQUENCE} FROM PUBLIC, anon, authenticated, service_role"
    )
    conn.execute(f"GRANT USAGE, SELECT ON SEQUENCE {SEQUENCE} TO dstruct_app")
    conn.execute("SELECT setval(%s::regclass,%s,%s)", (SEQUENCE, *archive["sequence"]))
    verify(conn, archive)


def seal(archive, key):
    nonce = os.urandom(12)
    payload = zlib.compress(json.dumps(archive).encode())
    return MAGIC + nonce + AESGCM(key).encrypt(nonce, payload, MAGIC)


def unseal(blob, key):
    require(blob.startswith(MAGIC), "Unknown archive format")
    offset = len(MAGIC)
    payload = AESGCM(key).decrypt(
        blob[offset : offset + 12], blob[offset + 12 :], MAGIC
    )
    return json.loads(zlib.decompress(payload))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "action", choices=["source", "target", "export", "restore", "verify"]
    )
    parser.add_argument("service")
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--secured", action="store_true")
    parser.add_argument("--writers-frozen", action="store_true")
    args = parser.parse_args()
    action = args.action
    if action in ("export", "restore", "verify"):
        require(
            args.archive and ROOT not in args.archive.resolve().parents,
            "Archive must be outside the repository",
        )
        key = bytes.fromhex(os.environ["DSTRUCT_BACKUP_KEY"])
        require(len(key) == 32, "Expected 32-byte archive key")
        if action != "export":
            archive = unseal(args.archive.read_bytes(), key)
    with connect(args.service) as conn:
        setup(conn, readonly=action != "restore")
        if action in ("export", "source"):
            if action == "export":
                require(args.writers_frozen, "Freeze writers before exporting")
            archive = snapshot(conn, args.secured)
            print(
                "Application bytes", archive["bytes"], "tables", len(archive["tables"])
            )
            print(
                "Extensions to review",
                [row[0] for row in conn.execute("SELECT extname FROM pg_extension")],
            )
            if action == "export":
                with args.archive.open("xb") as output:
                    output.write(seal(archive, key))
        elif action == "target":
            print("Target bytes", check_target(conn))
        elif action == "restore":
            restore(conn, archive)
        else:
            verify(conn, archive)
    print(action, "passed")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(
            "Stopped:",
            type(error).__name__,
            getattr(error, "sqlstate", None),
            file=sys.stderr,
        )
        sys.exit(1)
