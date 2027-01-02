"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { useOptionalCookieConsentContext } from "#/features/cookieConsent/context/CookieConsentContext";
import { CookieConsentBanner } from "#/features/cookieConsent/ui/CookieConsentBanner";
import { CookieConsentRoot } from "#/features/cookieConsent/ui/CookieConsentRoot";
import { sidePanelProfileHref } from "#/features/menuSidePanel/lib/sidePanelProfileHref";
import type { I18nProps } from "#/i18n/getI18nProps";
import type { Locales } from "#/i18n/i18n-types";
import { localeLabels, localesForLanguagePicker } from "#/i18n/labels";
import { localePathForPage } from "#/i18n/localePathForPage";
import { setStoredLocale } from "#/shared/browser-storage/localeStorage";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { I18nProvider } from "#/shared/ui/providers/I18nProvider";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import styles from "./shell.module.css";

export function HomeShell({
  i18n,
  locale,
  children,
}: {
  i18n: I18nProps;
  locale: Locales;
  children: ReactNode;
}) {
  return (
    <I18nProvider locale={locale} i18n={i18n}>
      <CookieConsentRoot Banner={CookieConsentBanner}>
        <Frame>{children}</Frame>
      </CookieConsentRoot>
    </I18nProvider>
  );
}

function AccountActions() {
  const { LL, locale } = useI18nContext();
  const [account, setAccount] = useState<{
    profile: string | null;
    signedIn: boolean;
  }>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    void import("next-auth/react")
      .then(async ({ getSession }) => {
        const session = await getSession({ broadcast: false });
        if (current)
          setAccount({
            profile: sidePanelProfileHref(session),
            signedIn: !!session?.user,
          });
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, []);
  if (failed) return <span role="alert">{LL.SIGN_IN_FAILED()}</span>;
  if (!account) return <span aria-busy="true">…</span>;
  return (
    <>
      {account.profile && (
        <Link
          prefetch={false}
          href={localePathForPage(locale, account.profile)}
        >
          {LL.PROFILE()}
        </Link>
      )}
      <Control
        onClick={async () => {
          try {
            const auth = await import("next-auth/react");
            if (account.signedIn) await auth.signOut();
            else await auth.signIn();
          } catch {
            setFailed(true);
          }
        }}
      >
        {account.signedIn ? LL.LOGOUT() : LL.SIGN_IN()}
      </Control>
    </>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { LL, locale } = useI18nContext();
  const consent = useOptionalCookieConsentContext();
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  // Next keeps this DOM tree in Activity across navigations. A return from
  // Privacy otherwise leaves the entire hero outside its intersection root.
  useLayoutEffect(() => {
    viewport.current?.scrollTo(0, 0);
    // A hidden modal still makes the destination inert until it is closed.
    const menu = dialog.current;
    return () => menu?.close();
  }, []);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const path = (route: string) => localePathForPage(locale, route);
  const nav = (
    <>
      <Link
        data-testid="app-bar-nav-daily"
        prefetch={false}
        href={path("/daily")}
      >
        {LL.DAILY_PROBLEM_NAV()}
      </Link>
      <Link
        data-testid="app-bar-nav-playground"
        className={ui.primary}
        prefetch={false}
        href={path("/playground")}
      >
        {LL.PLAYGROUND()} <Glyph name="arrow" />
      </Link>
    </>
  );
  return (
    <div ref={viewport} className={ui.theme + " " + styles.shell}>
      <header data-testid="app-bar" className={styles.bar}>
        <Link
          className={styles.logo}
          prefetch={false}
          href={path("/")}
          data-testid="app-bar-home-link"
        >
          <Image
            src="/android-chrome-192x192.png"
            alt=""
            width={28}
            height={28}
          />
          dStruct
        </Link>
        <nav aria-label={LL.MAIN_MENU()}>{nav}</nav>
        <Control
          aria-label={LL.OPEN_OPTIONS()}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            dialog.current?.showModal();
            setOpen(true);
          }}
        >
          <Glyph name="menu" />
        </Control>
      </header>
      <dialog
        className={styles.menu}
        ref={dialog}
        aria-labelledby="home-menu-title"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <div className={styles.title}>
            <strong id="home-menu-title">{LL.MAIN_MENU()}</strong>
            <Control
              aria-label={LL.CANCEL()}
              onClick={() => dialog.current?.close()}
            >
              <Glyph name="close" />
            </Control>
          </div>
          {open && (
            <>
              <nav>{nav}</nav>
              <Link prefetch={false} href={path("/projects")}>
                {LL.BROWSE_PROJECTS()}
              </Link>
              <label>
                {LL.LANGUAGE()}
                <select
                  value={locale}
                  onChange={(event) => {
                    const next = event.target.value as Locales;
                    setStoredLocale(next);
                    dialog.current?.close();
                    router.push(localePathForPage(next, "/"));
                  }}
                >
                  {localesForLanguagePicker.map((option) => (
                    <option key={option} value={option}>
                      {localeLabels[option]}
                    </option>
                  ))}
                </select>
              </label>
              <AccountActions />
            </>
          )}
        </div>
      </dialog>
      <main>{children}</main>
      <footer className={styles.footer}>
        <Link href={path("/privacy")} prefetch={false}>
          {LL.PRIVACY_POLICY()}
        </Link>
        <button
          disabled={!consent?.ready}
          onClick={consent?.openCookieSettings}
        >
          {LL.COOKIE_SETTINGS_LINK()}
        </button>
      </footer>
    </div>
  );
}
