import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata = {
  title: "Local sandbox",
  robots: { index: false, follow: false },
};

async function LocalOnly() {
  await connection();
  if (
    process.env.DSTRUCT_LOCAL_RUNNER !== "1" ||
    (await headers()).get("host") !== "localhost:3113"
  )
    notFound();
  const { Sandbox } = await import("#/features/sandbox/Sandbox");
  return <Sandbox />;
}
export default function Page() {
  return (
    <Suspense fallback={null}>
      <LocalOnly />
    </Suspense>
  );
}
