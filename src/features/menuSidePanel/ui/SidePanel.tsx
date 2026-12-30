import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import {
  useRouter as useAppRouter,
  usePathname,
  useSearchParams,
} from "next/navigation";
import React from "react";

import styles from "#/features/appBar/ui/navigation.module.css";
import { useOptionalCookieConsentContext } from "#/features/cookieConsent/context/CookieConsentContext";
import { sidePanelProfileHref } from "#/features/menuSidePanel/lib/sidePanelProfileHref";
import type { Locales } from "#/i18n/i18n-types";
import { loadLocaleAsync } from "#/i18n/i18n-util.async";
import { localeLabels, localesForLanguagePicker } from "#/i18n/labels";
import { localeSwitchHref } from "#/i18n/localeSwitchHref";
import { parseSelectLocaleValue } from "#/i18n/parseSelectLocaleValue";
import { setStoredLocale } from "#/shared/browser-storage/localeStorage";
import { useI18nContext } from "#/shared/hooks";
import { Select } from "#/shared/ui/studio/Controls";
import { Modal } from "#/shared/ui/studio/Modal";

import { GITHUB_URL } from "#/constants";

type SidePanelProps = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
};

export const SidePanel: React.FC<SidePanelProps> = ({ isOpen, setIsOpen }) => {
  const appRouter = useAppRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { LL, locale: activeLocale } = useI18nContext();

  const session = useSession();
  const cookieConsent = useOptionalCookieConsentContext();

  const profileHref =
    session.status === "authenticated"
      ? sidePanelProfileHref(session.data)
      : null;

  const handleOpenCookieSettings = () => {
    cookieConsent?.openCookieSettings();
    setIsOpen(false);
  };

  const handleChangeLocale = async (newLocale: Locales) => {
    if (newLocale === activeLocale) {
      return;
    }
    setStoredLocale(newLocale);
    await loadLocaleAsync(newLocale);
    const href = localeSwitchHref(
      pathname ?? "/",
      searchParams.toString(),
      newLocale,
    );
    appRouter.push(href);
    setIsOpen(false);
  };

  return (
    <Modal
      open={isOpen}
      title={LL.MAIN_MENU()}
      onClose={() => setIsOpen(false)}
    >
      <nav className={styles.list}>
        {profileHref && (
          <Link href={profileHref} onClick={() => setIsOpen(false)}>
            {LL.PROFILE()}
          </Link>
        )}
        <a href={GITHUB_URL}>GitHub</a>
        <a href={GITHUB_URL + "/issues"}>{LL.FEEDBACK()}</a>
        {session.status === "authenticated" && (
          <button onClick={() => void signOut()}>{LL.LOGOUT()}</button>
        )}
        <h3>{LL.SETTINGS()}</h3>
        <label>
          {LL.LANGUAGE()}
          <Select
            value={activeLocale ?? "en"}
            onChange={(event) => {
              const nextLocale = parseSelectLocaleValue(event.target.value);
              if (nextLocale) void handleChangeLocale(nextLocale);
            }}
          >
            {localesForLanguagePicker.map((option) => (
              <option key={option} value={option}>
                {localeLabels[option]}
              </option>
            ))}
          </Select>
        </label>
        <Link href="/privacy" onClick={() => setIsOpen(false)}>
          {LL.PRIVACY_POLICY()}
        </Link>
        {cookieConsent && (
          <button onClick={handleOpenCookieSettings}>
            {LL.COOKIE_SETTINGS_LINK()}
          </button>
        )}
        <button onClick={() => setIsOpen(false)}>{LL.CANCEL()}</button>
      </nav>
    </Modal>
  );
};
