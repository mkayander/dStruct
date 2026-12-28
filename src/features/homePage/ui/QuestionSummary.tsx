import Link from "next/link";

import { practiceHref } from "#/features/studio/practice";
import type { QuestionDataQuery } from "#/graphql/generated";
import { useI18nContext } from "#/shared/hooks";
import ui from "#/shared/ui/studio/controls.module.css";

import { dailyTarget } from "../lib/dailyTarget";
import styles from "./daily.module.css";

export function QuestionSummary({
  question,
}: {
  question: QuestionDataQuery["question"];
}) {
  const { LL, locale } = useI18nContext();
  const match = dailyTarget(question.titleSlug);
  return (
    <header>
      <h2>{question.title}</h2>
      <div className={styles.tags}>
        <strong>{question.difficulty}</strong>
        {question.topicTags.map((topic) => (
          <span key={topic.slug}>{topic.name}</span>
        ))}
      </div>
      <div className={styles.actions}>
        {match && (
          <Link
            data-match={match.kind}
            prefetch={false}
            href={practiceHref(locale, match.target.slug)}
            className={ui.primary}
          >
            {match.kind === "exact"
              ? LL.DAILY_EXACT()
              : LL.DAILY_RELATED() + " · " + match.target.title}
          </Link>
        )}
        <a
          href={
            "https://leetcode.com/problems/" +
            encodeURIComponent(question.titleSlug) +
            "/"
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          {LL.DAILY_EXTERNAL()}
        </a>
      </div>
    </header>
  );
}
