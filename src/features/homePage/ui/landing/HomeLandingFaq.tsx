import { LandingReveal } from "#/features/homePage/ui/landing/LandingReveal";
import type { TranslationFunctions } from "#/i18n/i18n-types";

import styles from "./legacy.module.css";

export type HomeLandingFaqProps = {
  LL: TranslationFunctions;
};

export const HomeLandingFaq: React.FC<HomeLandingFaqProps> = ({ LL }) => {
  const items = [
    { q: LL.HOME_FAQ_Q_01(), a: LL.HOME_FAQ_A_01() },
    { q: LL.HOME_FAQ_Q_02(), a: LL.HOME_FAQ_A_02() },
    { q: LL.HOME_FAQ_Q_03(), a: LL.HOME_FAQ_A_03() },
    { q: LL.HOME_FAQ_Q_04(), a: LL.HOME_FAQ_A_04() },
    { q: LL.HOME_FAQ_Q_05(), a: LL.HOME_FAQ_A_05() },
    { q: LL.HOME_FAQ_Q_06(), a: LL.HOME_FAQ_A_06() },
    { q: LL.HOME_FAQ_Q_07(), a: LL.HOME_FAQ_A_07() },
    { q: LL.HOME_FAQ_Q_08(), a: LL.HOME_FAQ_A_08() },
    { q: LL.HOME_FAQ_Q_09(), a: LL.HOME_FAQ_A_09() },
    { q: LL.HOME_FAQ_Q_10(), a: LL.HOME_FAQ_A_10() },
    { q: LL.HOME_FAQ_Q_11(), a: LL.HOME_FAQ_A_11() },
    { q: LL.HOME_FAQ_Q_12(), a: LL.HOME_FAQ_A_12() },
    { q: LL.HOME_FAQ_Q_13(), a: LL.HOME_FAQ_A_13() },
    { q: LL.HOME_FAQ_Q_14(), a: LL.HOME_FAQ_A_14() },
  ];

  return (
    <section
      id="faq"
      aria-labelledby="landing-faq-heading"
      className={styles.wrap}
    >
      <LandingReveal>
        <h2 id="landing-faq-heading">{LL.HOME_SECTION_FAQ()}</h2>
      </LandingReveal>
      {items.map((item) => (
        <details key={item.q}>
          <summary>{item.q}</summary>
          <p>{item.a}</p>
        </details>
      ))}
    </section>
  );
};
