import { describe, expect, it } from "vitest";

import { runtimePoolOptions } from "../runtimePoolOptions";

const database =
  "postgresql://dstruct_app.example@aws-0-eu-central-1.pooler.supabase.com:6543/postgres";
const settings = { database, preview: false, certificate: "one\\ntwo" };

describe("runtime pool", () => {
  it("uses a bounded pool with verified TLS", () => {
    expect(runtimePoolOptions(settings)).toMatchObject({
      max: 3,
      ssl: { ca: "one\ntwo", rejectUnauthorized: true },
    });
  });
  it("separates preview from production and defaults to an unavailable local port", () => {
    const preview = { ...settings, preview: true };
    expect(runtimePoolOptions(preview).connectionString).toContain(
      "127.0.0.1:1/",
    );
    const previewDatabase = "postgresql://test@localhost/test";
    expect(runtimePoolOptions({ ...preview, previewDatabase })).toEqual({
      connectionString: previewDatabase,
    });
  });
  it("rejects privileged pool users and URL overrides", () => {
    for (const invalid of [
      database.replace("dstruct_app", "postgres"),
      database.replace(":6543", ":5432"),
      database + "?sslmode=no-verify",
    ]) {
      expect(() =>
        runtimePoolOptions({ ...settings, database: invalid }),
      ).toThrow();
    }
    expect(() =>
      runtimePoolOptions({ ...settings, certificate: undefined }),
    ).toThrow();
  });
});
