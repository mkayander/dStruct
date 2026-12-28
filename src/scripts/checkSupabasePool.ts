import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "#/server/db/generated/client";
import { runtimePoolOptions } from "#/server/db/runtimePoolOptions";

async function probe() {
  const options = runtimePoolOptions({
    database: process.env.DSTRUCT_TEST_POOL_URL ?? "",
    certificate: process.env.SUPABASE_DB_CA,
    preview: false,
  });
  if (!options.ssl) throw new Error("Expected the Supabase pooler");
  const client = new PrismaClient({ adapter: new PrismaPg(options) });
  try {
    await client.$transaction(async (transaction) => {
      const [role] = await transaction.$queryRaw<{ allowed: boolean }[]>`
        SELECT current_user = 'dstruct_app' AND NOT rolbypassrls AND NOT rolsuper
          AND NOT has_schema_privilege('public','CREATE') AS allowed
        FROM pg_roles WHERE rolname = current_user`;
      if (!role?.allowed) throw new Error("Unexpected role privileges");
      await transaction.$executeRaw`CREATE TEMP TABLE pool_probe (id int) ON COMMIT DROP`;
      await transaction.$executeRaw`INSERT INTO pool_probe VALUES (42)`;
      const [result] = await transaction.$queryRaw<
        { id: number }[]
      >`SELECT id FROM pool_probe`;
      if (result?.id !== 42) throw new Error("Transaction lost state");
    });
    await client.$disconnect();
    await client.$queryRaw`SELECT 1`;
  } finally {
    await client.$disconnect();
  }
}

const checks = await Promise.allSettled(Array.from({ length: 4 }, probe));
const failures = checks.filter((check) => check.status === "rejected");
if (failures.length) {
  for (const failure of failures) {
    console.error(
      failure.reason?.name,
      failure.reason?.code,
      failure.reason?.meta?.driverAdapterError?.cause?.kind,
    );
  }
  throw new Error(`${failures.length} pool probes failed`);
}
console.log("Four concurrent transactions and reconnects passed");
