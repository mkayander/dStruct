import Link from "next/link";
import React from "react";

import { PrivacyCookieInventoryTable } from "#/features/privacy/ui/PrivacyCookieInventoryTable";
import type { TranslationFunctions } from "#/i18n/i18n-types";

import styles from "./privacy.module.css";

const PrivacySection: React.FC<{
  title: string;
  children: React.ReactNode;
}> = ({ title, children }) => (
  <section>
    <h2>{title}</h2>
    {children}
  </section>
);

const PrivacyParagraph: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <p>{children}</p>;

type PrivacyPageContentProps = {
  LL: TranslationFunctions;
  homePath: string;
};

/** Server-rendered privacy policy body (marketing layout supplies client chrome). */
export const PrivacyPageContent: React.FC<PrivacyPageContentProps> = ({
  LL,
  homePath,
}) => (
  <article className={styles.policy}>
    <h1>{LL.PRIVACY_PAGE_TITLE()}</h1>
    <PrivacyParagraph>{LL.PRIVACY_INTRO()}</PrivacyParagraph>
    <PrivacyParagraph>{LL.PRIVACY_LAST_UPDATED()}</PrivacyParagraph>

    <PrivacySection title={LL.PRIVACY_CONTROLLER_TITLE()}>
      <PrivacyParagraph>{LL.PRIVACY_CONTROLLER_BODY()}</PrivacyParagraph>
      <PrivacyParagraph>
        {LL.PRIVACY_CONTACT_INTRO()}{" "}
        <a href={`mailto:${LL.PRIVACY_CONTACT_EMAIL()}`}>
          {LL.PRIVACY_CONTACT_EMAIL()}
        </a>
        .
      </PrivacyParagraph>
    </PrivacySection>

    <PrivacySection title={LL.PRIVACY_DATA_COLLECTED_TITLE()}>
      <PrivacyParagraph>{LL.PRIVACY_DATA_COLLECTED_BODY()}</PrivacyParagraph>
    </PrivacySection>

    <PrivacySection title={LL.PRIVACY_LEGAL_BASES_TITLE()}>
      <PrivacyParagraph>{LL.PRIVACY_LEGAL_BASES_BODY()}</PrivacyParagraph>
    </PrivacySection>

    <PrivacySection title={LL.PRIVACY_RETENTION_TITLE()}>
      <PrivacyParagraph>{LL.PRIVACY_RETENTION_BODY()}</PrivacyParagraph>
    </PrivacySection>

    <PrivacySection title={LL.PRIVACY_RIGHTS_TITLE()}>
      <PrivacyParagraph>{LL.PRIVACY_RIGHTS_BODY()}</PrivacyParagraph>
      <PrivacyParagraph>{LL.PRIVACY_WITHDRAW_CONSENT_BODY()}</PrivacyParagraph>
    </PrivacySection>

    <PrivacySection title={LL.PRIVACY_SUBPROCESSORS_TITLE()}>
      <PrivacyParagraph>{LL.PRIVACY_SUBPROCESSORS_BODY()}</PrivacyParagraph>
    </PrivacySection>

    <PrivacySection title={LL.PRIVACY_TRANSFERS_TITLE()}>
      <PrivacyParagraph>{LL.PRIVACY_TRANSFERS_BODY()}</PrivacyParagraph>
    </PrivacySection>

    <PrivacySection title={LL.PRIVACY_COOKIES_SECTION_TITLE()}>
      <PrivacyParagraph>{LL.PRIVACY_COOKIES_OVERVIEW_BODY()}</PrivacyParagraph>

      <h3>{LL.PRIVACY_COOKIES_ESSENTIAL_TITLE()}</h3>
      <PrivacyParagraph>{LL.PRIVACY_COOKIES_ESSENTIAL_BODY()}</PrivacyParagraph>

      <h3>{LL.PRIVACY_COOKIES_PREFERENCES_TITLE()}</h3>
      <PrivacyParagraph>
        {LL.PRIVACY_COOKIES_PREFERENCES_BODY()}
      </PrivacyParagraph>

      <h3>{LL.PRIVACY_COOKIES_ANALYTICS_TITLE()}</h3>
      <PrivacyParagraph>{LL.PRIVACY_COOKIES_ANALYTICS_BODY()}</PrivacyParagraph>

      <h3>{LL.PRIVACY_COOKIE_TABLE_TITLE()}</h3>
      <PrivacyParagraph>{LL.PRIVACY_COOKIE_TABLE_INTRO()}</PrivacyParagraph>
      <PrivacyCookieInventoryTable LL={LL} />
    </PrivacySection>

    <PrivacySection title={LL.PRIVACY_EXECUTION_TITLE()}>
      <PrivacyParagraph>{LL.PRIVACY_EXECUTION_BODY()}</PrivacyParagraph>
    </PrivacySection>

    <PrivacySection title={LL.PRIVACY_CCPA_TITLE()}>
      <PrivacyParagraph>{LL.PRIVACY_CCPA_BODY()}</PrivacyParagraph>
    </PrivacySection>

    <p>
      <Link href={homePath} style={{ color: "inherit" }}>
        {LL.DASHBOARD()}
      </Link>
    </p>
  </article>
);
