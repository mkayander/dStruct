"""Run against a disposable, loopback-only PostgreSQL cluster with no application roles."""

import base64
import hashlib
import os
import secrets
import unittest
from time import monotonic

import psycopg
from psycopg import sql
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

import supabase_transfer as transfer


class TransferTest(unittest.TestCase):
    def test_roundtrip(self):
        port = int(os.environ["DSTRUCT_TEST_PORT"])
        settings = dict(host="127.0.0.1", port=port, connect_timeout=5)
        roles = ("anon", "authenticated", "service_role", "dstruct_app")
        prefix = "dstruct_test_" + secrets.token_hex(6)
        admin = psycopg.connect(**settings, dbname="postgres", autocommit=True)
        self.addCleanup(admin.close)
        for role in roles:
            identifier = sql.Identifier(role)
            admin.execute(
                sql.SQL("CREATE ROLE {} ").format(identifier)
                + sql.SQL("LOGIN" if role == "dstruct_app" else "NOLOGIN")
            )
            self.addCleanup(admin.execute, sql.SQL("DROP ROLE {}").format(identifier))

        def database(suffix):
            name = prefix + suffix
            identifier = sql.Identifier(name)
            admin.execute(sql.SQL("CREATE DATABASE {}").format(identifier))
            self.addCleanup(
                admin.execute, sql.SQL("DROP DATABASE {}").format(identifier)
            )
            connection = psycopg.connect(**settings, dbname=name)
            self.addCleanup(connection.close)
            return connection

        source = database("_source")
        target = database("_target")
        recovery = database("_recovery")
        secret = hashlib.scrypt(
            b"synthetic-only",
            salt=b"prisma-field-encryption",
            n=16384,
            r=8,
            p=1,
            dklen=32,
        )
        nonce = os.urandom(12)
        encrypted = AESGCM(secret).encrypt(nonce, b"fixture", None)
        token = base64.b64encode(nonce + encrypted[-16:] + encrypted[:-16]).decode()
        with source.transaction():
            source.execute(transfer.DDL)
            source.execute(
                'INSERT INTO "LeetCodeUser" (username,token,"userAvatar","updatedAt") VALUES (%s,%s,%s,now())',
                ("fixture", token, "icon"),
            )
            source.execute("""
                INSERT INTO "User" (id,"leetCodeUsername","updatedAt") VALUES ('owner','fixture',now());
                INSERT INTO "Account" (id,"userId",type,provider,"providerAccountId","updatedAt")
                  VALUES ('account','owner','test','local','synthetic',now());
                INSERT INTO "Session" (id,"userId","sessionToken",expires,"updatedAt")
                  VALUES ('session','owner','synthetic',now(),now());
                INSERT INTO "VerificationToken" (identifier,token,expires,"updatedAt")
                  VALUES ('fixture','token',now(),now());
                INSERT INTO "Problem" (title,"updatedAt") VALUES ('fixture',now());
                SELECT setval('"Problem_id_seq"',1234,false);
                INSERT INTO "PlaygroundProject" (id,"userId",title,slug,category,"updatedAt")
                  VALUES ('project','owner','Private','private','GRAPH',now());
                INSERT INTO "PlaygroundSolution" (id,"projectId",title,slug,code,"updatedAt")
                  VALUES ('solution','project','Answer','answer',E'first\\nsecond',now());
                INSERT INTO "PlaygroundTestCase" (id,"projectId",title,slug,args,"updatedAt")
                  VALUES ('case','project','Test','test','[1,2]',now());
            """)
        with source.transaction():
            transfer.setup(source)
            snapshot = transfer.snapshot(source)
        self.assertEqual(
            [entry["rows"] for entry in snapshot["tables"].values()], [1] * 9
        )
        key = AESGCM.generate_key(bit_length=256)
        archive = transfer.seal(snapshot, key)
        with self.assertRaises(InvalidTag):
            transfer.unseal(archive[:-1] + bytes([archive[-1] ^ 1]), key)
        with self.assertRaisesRegex(
            ValueError, "tables mismatch"
        ), target.transaction():
            transfer.setup(target, False)
            invalid = transfer.unseal(archive, key)
            invalid["tables"]["Problem"]["digest"] = "invalid"
            transfer.restore(target, invalid)
        with target.transaction():
            transfer.setup(target, False)
            transfer.restore(target, transfer.unseal(archive, key))
        with self.assertRaisesRegex(ValueError, "populated"), target.transaction():
            transfer.restore(target, snapshot)
        for role in ("anon", "authenticated"):
            with self.assertRaises(
                psycopg.errors.InsufficientPrivilege
            ), target.transaction():
                target.execute(
                    sql.SQL("SET LOCAL ROLE {}").format(sql.Identifier(role))
                )
                target.execute('SELECT * FROM "User"')
        with target.transaction():
            target.execute("SET LOCAL ROLE dstruct_app")
            encrypted_token = base64.b64decode(
                target.execute('SELECT token FROM "LeetCodeUser"').fetchone()[0]
            )
            self.assertEqual(
                AESGCM(secret).decrypt(
                    encrypted_token[:12],
                    encrypted_token[28:] + encrypted_token[12:28],
                    None,
                ),
                b"fixture",
            )
            self.assertEqual(
                target.execute('UPDATE "Problem" SET solved=true').rowcount, 1
            )
        with self.assertRaisesRegex(
            ValueError, "tables mismatch"
        ), target.transaction():
            transfer.verify(target, snapshot)
        with target.transaction():
            target.execute('UPDATE "Problem" SET solved=false')
            target.execute("""SELECT setval('"Problem_id_seq"',34,true)""")
        with self.assertRaisesRegex(
            ValueError, "sequence mismatch"
        ), target.transaction():
            transfer.verify(target, snapshot)
        with target.transaction():
            transfer.setup(target)
            backup = transfer.seal(transfer.snapshot(target, secured=True), key)
        start = monotonic()
        with recovery.transaction():
            transfer.setup(recovery, False)
            transfer.restore(recovery, transfer.unseal(backup, key))
        print(f"Secured recovery verified in {monotonic()-start:.3f}s")


if __name__ == "__main__":
    unittest.main()
