import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { sandboxRelease } from "#/features/sandbox/release";

export const metadata = {
  title: "Code sandbox",
  robots: { index: false, follow: false },
};

async function GuestSandbox() {
  await connection();
  const release = sandboxRelease((await headers()).get("host"));
  if (!release.languages.length) notFound();
  const { Sandbox } = await import("#/features/sandbox/Sandbox");
  return <Sandbox release={release} />;
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <GuestSandbox />
    </Suspense>
  );
}
