"use client";
import Link from "next/link";

import { useDailyQuestionData } from "#/api";
import { practiceHref } from "#/features/studio/practice";
import { useI18nContext } from "#/shared/hooks";
import ui from "#/shared/ui/studio/controls.module.css";

import styles from "./daily.module.css";
import { DailyProblem } from "./DailyProblem/DailyProblem";
import { QuestionSummary } from "./QuestionSummary";

export function DailyPageView() {
  const { LL, locale } = useI18nContext();
  const { loading, error, data } = useDailyQuestionData();
  const question = data?.question;
  if (loading && !question)
    return <div className={styles.loading} aria-busy="true" />;
  if (!question)
    return (
      <section>
        <p role={error ? "alert" : "status"}>
          {error ? LL.HOME_DAILY_QUESTION_ERROR() : LL.DAILY_MISSING()}
        </p>
        <Link
          className={ui.primary}
          href={practiceHref(locale, "two-sum")}
          prefetch={false}
        >
          Two Sum →
        </Link>
      </section>
    );
  return (
    <article>
      <QuestionSummary question={question} />
      <DailyProblem content={question.content} />
      <footer className={styles.tags}>
        <span>
          {LL.DAILY_STATS()} · {question.stats.acRate}%
        </span>
        <span>
          {question.stats.totalAccepted} / {question.stats.totalSubmission}
        </span>
        <span>
          {LL.DAILY_VOTES()} · ↑ {question.likes} · ↓ {question.dislikes}
        </span>
      </footer>
    </article>
  );
}
