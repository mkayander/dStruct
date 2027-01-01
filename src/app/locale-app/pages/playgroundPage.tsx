import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import { Mission } from "#/features/pip/Entry";
import { PlaygroundInitialDataProvider } from "#/features/playground/context/PlaygroundInitialDataContext";
import { resolvePlaygroundPageSeo } from "#/features/playground/lib/resolvePlaygroundPageSeo";
import { PlaygroundPageView } from "#/features/playground/ui/PlaygroundPageView";
import { playgroundSandbox } from "#/features/sandbox/release";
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
  searchParams: Promise<{ view?: string; language?: string }>;
};

export async function PlaygroundPage({
  params,
  searchParams,
}: PlaygroundPageProps) {
  await connection();
  const { slug, lang: langParam } = await params;
  const { view: viewParam, language } = await searchParams;
  const locale = langParam
    ? (resolveLangParamSync(langParam) ?? baseLocale)
    : baseLocale;
  const basePath = playgroundBasePathForLocale(locale);
  const headerList = await headers();
  const { local, release, available } = playgroundSandbox(
    headerList.get("host"),
  );
  if (!slug?.length && viewParam === "pip") {
    const viewer = (await getRequestSession())?.user.id ?? null;
    return (
      <Mission
        key={viewer}
        viewer={viewer}
        tracing={local || release.tracing}
        languages={local ? ["javascript", "python"] : release.languages}
      />
    );
  }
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
  let lastPathCookie = null;
  if (rawLastPathCookie) {
    try {
      lastPathCookie = decodeURIComponent(rawLastPathCookie);
    } catch {
      /* Ignore malformed saved paths. */
    }
  }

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
    language,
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
