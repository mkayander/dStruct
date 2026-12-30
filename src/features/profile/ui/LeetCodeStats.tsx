import React, { useMemo } from "react";

import type {
  Difficulty,
  GetUserProfileQueryResult,
  QuestionCount,
  SubmissionNum,
} from "#/graphql/generated";
import { CircularPercentage } from "#/shared/ui/atoms/CircularPercentage/CircularPercentage";
import { DataSection } from "#/shared/ui/templates/DataSection";

import styles from "./profile.module.css";

type SubmissionsData = {
  allQuestionsCount: Record<keyof typeof Difficulty, QuestionCount>;
  acSubmissionNum: Record<keyof typeof Difficulty, SubmissionNum>;
};

const titlesMap: Record<keyof typeof Difficulty, string> = {
  All: "Total Questions Solved",
  Easy: "Easy Questions Solved",
  Medium: "Medium Questions Solved",
  Hard: "Hard Questions Solved",
};

interface LeetCodeStatsProps {
  userProfile: GetUserProfileQueryResult;
}

export const LeetCodeStats: React.FC<LeetCodeStatsProps> = ({
  userProfile,
}) => {
  const matchedUser = userProfile?.data?.matchedUser;

  const submissionsData = useMemo<SubmissionsData | null>(() => {
    if (!userProfile.data?.matchedUser) return null;

    const mapItems = (item: QuestionCount | SubmissionNum) => [
      item.difficulty,
      item,
    ];
    const obj = {
      allQuestionsCount: Object.fromEntries(
        userProfile.data.allQuestionsCount.map(mapItems),
      ),
      acSubmissionNum: Object.fromEntries(
        userProfile.data.matchedUser.submitStats.acSubmissionNum.map(mapItems),
      ),
    };

    return obj;
  }, [userProfile.data]);

  const total = submissionsData?.allQuestionsCount.All?.count ?? 0;
  return (
    <DataSection title="LeetCode Stats" isLoading={userProfile.loading}>
      {matchedUser ? (
        <div className={styles.summary}>
          <dl className={styles.stats}>
            <div>
              <dt>Ranking</dt>
              <dd>{matchedUser.profile.ranking?.toLocaleString() ?? "—"}</dd>
            </div>
            {matchedUser.submitStats.acSubmissionNum.map((item) => (
              <div key={item.difficulty}>
                <dt>{titlesMap[item.difficulty]}</dt>
                <dd>
                  {item.count} /{" "}
                  {submissionsData?.allQuestionsCount[item.difficulty]?.count ??
                    "—"}
                </dd>
              </div>
            ))}
          </dl>
          <CircularPercentage
            value={
              total
                ? ((submissionsData?.acSubmissionNum.All?.count ?? 0) / total) *
                  100
                : 0
            }
          />
        </div>
      ) : (
        <p>No LeetCode profile found!</p>
      )}
    </DataSection>
  );
};
