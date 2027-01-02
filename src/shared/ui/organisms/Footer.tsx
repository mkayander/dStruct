import Link from "next/link";
import React from "react";

import { useOptionalCookieConsentContext } from "#/features/cookieConsent/context/CookieConsentContext";
import { useI18nContext } from "#/shared/hooks";

export const Footer: React.FC = () => {
  const { LL } = useI18nContext();
  const cookieConsent = useOptionalCookieConsentContext();

  return (
    <footer
      style={{
        display: "flex",
        gap: 18,
        flexWrap: "wrap",
        padding: "32px 20px",
        maxWidth: 1200,
        margin: "auto",
        fontSize: 13,
        color: "var(--ds-secondary)",
      }}
    >
      <span>© Max Kayander, 2026.</span>
      <Link href="/privacy" style={{ color: "inherit" }}>
        {LL.PRIVACY_POLICY()}
      </Link>
      {cookieConsent && (
        <button
          type="button"
          disabled={!cookieConsent.ready}
          onClick={cookieConsent.openCookieSettings}
          style={{
            padding: 0,
            color: "inherit",
            background: "none",
            border: 0,
            cursor: "pointer",
            font: "inherit",
            textDecoration: "underline",
          }}
        >
          {LL.COOKIE_SETTINGS_LINK()}
        </button>
      )}
    </footer>
  );
};
