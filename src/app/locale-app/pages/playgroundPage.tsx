import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import { PlaygroundInitialDataProvider } from "#/features/playground/context/PlaygroundInitialDataContext";
import { resolvePlaygroundPageSeo } from "#/features/playground/lib/resolvePlaygroundPageSeo";
import { PlaygroundPageView } from "#/features/playground/ui/PlaygroundPageView";
import { sandboxRelease } from "#/features/sandbox/release";
import { SandboxAvailable, SandboxEntry } from "#/features/sandbox/SandboxLink";
import { baseLocale } from "#/i18n/i18n-util";
import { getRequestSession } from "#/server/auth/getRequestSession";
import { getPlaygroundInitialData } from "#/server/playground/getPlaygroundInitialData";
import { resolveCanonicalPlaygroundRedirect } from "#/server/playground/resolveCanonicalPlaygroundRedirect";
import { serializePlaygroundInitialData } from "#/server/playground/serializePlaygroundInitialData";
import { APP_ROUTER_SSR_DEVICE_TYPE_HEADER } from "#/shared/lib/appRouterLocaleHeader";
import { LAST_PLAYGROUND_PATH_COOKIE } from "#/shared/lib/playgroundLastPathCookie";
import { playgroundBasePathForLocale } from "#/shared/lib/playgroundRoute";
import { parseSsrDeviceTypeHeader } from "#/shared/lib/ssrDevice";

import { publicAppMetadata } from "#/app/locale-app/publicAppMetadata";
import { resolveLangParamSync } from "#/app/locale-app/resolveLangParam";

/** Playground — instant shell; public data prefetched on server; fallback via loading.tsx. */
export const instant = true;

export async function generateDefaultLocalePlaygroundMetadata({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const slugStr = slug?.[0];
  const pagePath = slugStr ? `/playground/${slugStr}` : "/playground";
  const { pageTitle, pageDescription } = await resolvePlaygroundPageSeo(
    baseLocale,
    slugStr,
  );

  return publicAppMetadata({
    locale: baseLocale,
    pagePath,
    title: pageTitle,
    description: pageDescription,
  });
}

export async function generateLangPlaygroundMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug?: string[] }>;
}): Promise<Metadata> {
  const { lang: langParam, slug } = await params;
  const locale = resolveLangParamSync(langParam);
  if (!locale) {
    return {};
  }
  const slugStr = slug?.[0];
  const pagePath = slugStr ? `/playground/${slugStr}` : "/playground";
  const { pageTitle, pageDescription } = await resolvePlaygroundPageSeo(
    locale,
    slugStr,
  );

  return publicAppMetadata({
    locale,
    pagePath,
    title: pageTitle,
    description: pageDescription,
  });
}

type PlaygroundPageProps = {
  params: Promise<{ slug?: string[]; lang?: string }>;
  searchParams: Promise<{ view?: string }>;
};

export async function PlaygroundPage({
  params,
  searchParams,
}: PlaygroundPageProps) {
  await connection();
  const { slug, lang: langParam } = await params;
  const { view: viewParam } = await searchParams;
  const locale = langParam
    ? (resolveLangParamSync(langParam) ?? baseLocale)
    : baseLocale;
  const basePath = playgroundBasePathForLocale(locale);
  const headerList = await headers();
  const host = headerList.get("host");
  const release = sandboxRelease(host);
  const local =
    process.env.DSTRUCT_LOCAL_RUNNER === "1" && host === "localhost:3113";
  const available = local || release.languages.length > 0;
  // Sandbox drafts are separate from projects. Never resolve a saved exercise
  // or request its data when the guest explicitly opens the blank workspace.
  if (!slug?.length && viewParam === "sandbox") {
    if (!available) notFound();
    const viewer = (await getRequestSession())?.user.id ?? null;
    return (
      <SandboxEntry
        key={viewer}
        viewer={viewer}
        playground
        release={local ? undefined : release}
      />
    );
  }

  const cookieStore = await cookies();
  const rawLastPathCookie =
    cookieStore.get(LAST_PLAYGROUND_PATH_COOKIE)?.value ?? null;
  const lastPathCookie = rawLastPathCookie
    ? decodeURIComponent(rawLastPathCookie)
    : null;

  const ssrDeviceType =
    parseSsrDeviceTypeHeader(
      headerList.get(APP_ROUTER_SSR_DEVICE_TYPE_HEADER),
    ) ?? "desktop";

  const redirectPath = await resolveCanonicalPlaygroundRedirect({
    basePath,
    slug: slug ?? [],
    lastPathCookie,
    ssrDeviceType,
    viewParam,
  });

  if (redirectPath) {
    redirect(redirectPath);
  }

  const [projectSlug, caseSlug, solutionSlug] = slug ?? [];
  const { initialData, fetchedAt } = serializePlaygroundInitialData(
    await getPlaygroundInitialData(projectSlug, caseSlug, solutionSlug),
  );

  return (
    <PlaygroundInitialDataProvider
      initialData={initialData}
      viewerId={(await getRequestSession())?.user.id ?? null}
      fetchedAt={fetchedAt}
    >
      <SandboxAvailable value={available}>
        <PlaygroundPageView />
      </SandboxAvailable>
    </PlaygroundInitialDataProvider>
  );
}
