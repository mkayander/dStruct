import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";

import { playgroundSandbox } from "#/features/sandbox/release";
import { lessonSlug } from "#/features/studio/lesson";
import { scenes, studioHref } from "#/features/studio/manifest";
import { practice, practiceHref } from "#/features/studio/practice";
import { StudioHero } from "#/features/studio/Studio";
import type { Locales, TranslationFunctions } from "#/i18n/i18n-types";
import { localePathForPage } from "#/i18n/localePathForPage";
import ui from "#/shared/ui/studio/controls.module.css";

import styles from "./home.module.css";

// Keep the request-specific host check outside the static Home shell.
async function SandboxAction({ href, label }: { href: string; label: string }) {
  const { available } = playgroundSandbox((await headers()).get("host"));
  if (!available) return null;
  return (
    // A document navigation applies the sandbox's isolation headers.
    <a href={href}>{label} ↗</a>
  );
}

export function Home({
  LL,
  locale,
}: {
  LL: TranslationFunctions;
  locale: Locales;
}) {
  const questions = [
    [LL.HOME_FAQ_Q_01(), LL.HOME_FAQ_A_01()],
    [LL.HOME_FAQ_Q_02(), LL.HOME_FAQ_A_02()],
    [LL.HOME_FAQ_Q_03(), LL.HOME_FAQ_A_03()],
    [LL.HOME_FAQ_Q_04(), LL.HOME_FAQ_A_04()],
    [LL.HOME_FAQ_Q_05(), LL.HOME_FAQ_A_05()],
    [LL.HOME_FAQ_Q_06(), LL.HOME_FAQ_A_06()],
    [LL.HOME_FAQ_Q_07(), LL.HOME_FAQ_A_07()],
    [LL.HOME_FAQ_Q_08(), LL.HOME_FAQ_A_08()],
    [LL.HOME_FAQ_Q_09(), LL.HOME_FAQ_A_09()],
    [LL.HOME_FAQ_Q_10(), LL.HOME_FAQ_A_10()],
    [LL.HOME_FAQ_Q_11(), LL.HOME_FAQ_A_11()],
    [LL.HOME_FAQ_Q_12(), LL.HOME_FAQ_A_12()],
    [LL.HOME_FAQ_Q_13(), LL.HOME_FAQ_A_13()],
    [LL.HOME_FAQ_Q_14(), LL.HOME_FAQ_A_14()],
  ];
  return (
    <div className={ui.theme + " " + styles.home}>
      <StudioHero locale={locale}>
        <span className={ui.label}>dStruct / Algorithm studio</span>
        <h1>{LL.HOME_LANDING_TITLE()}</h1>
        <p>{LL.STUDIO_INTRO()}</p>
      </StudioHero>
      <div className={styles.body}>
        <section className={styles.swap}>
          <div>
            <span className={ui.label}>Quick sort · 01</span>
            <h2 id="landing-capabilities-heading">{LL.STUDIO_WORKED()}</h2>
            <p>{LL.STUDIO_SWAP()}</p>
            <Link href={studioHref(locale, scenes[0], 0)} prefetch={false}>
              {LL.STUDIO_EDIT()} ↗
            </Link>
          </div>
          <div className={styles.diagram}>
            <div>
              Before <b>7</b>
              <span>···</span>
              <b>1</b>
            </div>
            <div>
              After <b>1</b>
              <span>···</span>
              <b>7</b>
            </div>
          </div>
        </section>
        <section className={styles.structures}>
          <h2>{LL.STUDIO_MORE()}</h2>
          <div>
            <Link href={studioHref(locale, scenes[1], 0)} prefetch={false}>
              <samp>1 → (3, 2)</samp>
              {LL.HOME_DEMO_TREE()} ↗
            </Link>
            <Link
              href={practiceHref(locale, "reverse-linked-list")}
              prefetch={false}
            >
              <samp>1 → 2 → 3</samp>Linked list ↗
            </Link>
            <Link
              href={localePathForPage(
                locale,
                "/playground/studio-prefix-v1/case-1/solution-1?view=code",
              )}
              prefetch={false}
            >
              <samp>runner → run</samp>
              {LL.HOME_DEMO_TRIE()} ↗
            </Link>
          </div>
          <Link
            className={styles.lesson}
            prefetch={false}
            href={
              localePathForPage(
                locale,
                "/playground/" + lessonSlug + "/case-1/solution-1",
              ) + "?view=code&demo=debug"
            }
          >
            {LL.LESSON_CTA()} →
          </Link>
          {(process.env.DSTRUCT_SANDBOX === "enabled" ||
            process.env.DSTRUCT_LOCAL_RUNNER === "1") && (
            <Suspense fallback={null}>
              <SandboxAction
                href={localePathForPage(locale, "/playground?view=sandbox")}
                label={LL.SANDBOX_OPEN()}
              />
            </Suspense>
          )}
          <details className={styles.practice}>
            <summary>{LL.STUDIO_PRACTICE()}</summary>
            {practice.map(({ title, slug }) => (
              <Link
                key={slug}
                href={practiceHref(locale, slug)}
                prefetch={false}
              >
                {title} ↗
              </Link>
            ))}
          </details>
          <Link
            href={localePathForPage(locale, "/playground?view=browse")}
            prefetch={false}
          >
            {LL.BROWSE_PROJECTS()} →
          </Link>
        </section>
        <section
          id="faq"
          aria-labelledby="landing-faq-heading"
          className={styles.faq}
        >
          <h2 id="landing-faq-heading">{LL.HOME_SECTION_FAQ()}</h2>
          {questions.map(([question, answer], index) => (
            <details key={question} open={index === 0}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      </div>
    </div>
  );
}
