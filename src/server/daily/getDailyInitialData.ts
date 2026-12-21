import type { NormalizedCacheObject } from "@apollo/client";

import { createApolloClient } from "#/graphql/createApolloClient";
import {
  QuestionDataDocument,
  QuestionOfTodayDocument,
} from "#/graphql/generated";

const DAILY_PREFETCH_TIMEOUT_MS = 10_000;

async function fetchDailyInitialData(): Promise<NormalizedCacheObject | null> {
  const client = createApolloClient({ ssr: true });

  const todayResult = await client.query({
    query: QuestionOfTodayDocument,
    fetchPolicy: "network-only",
  });

  const titleSlug =
    todayResult.data.activeDailyCodingChallengeQuestion?.question?.titleSlug;

  if (titleSlug) {
    await client.query({
      query: QuestionDataDocument,
      variables: { titleSlug },
      fetchPolicy: "network-only",
    });
  }

  // Apollo uses null-prototype records that React cannot serialize across the RSC boundary.
  return structuredClone(client.cache.extract());
}

/**
 * Prefetch today's LeetCode daily question for RSC + Apollo cache hydration.
 * Returns null when upstream GraphQL is unavailable (client hooks refetch).
 */
export async function getDailyInitialData(): Promise<NormalizedCacheObject | null> {
  try {
    const result = await Promise.race([
      fetchDailyInitialData(),
      new Promise<null>((resolve) => {
        setTimeout(() => resolve(null), DAILY_PREFETCH_TIMEOUT_MS);
      }),
    ]);
    return result;
  } catch (error) {
    console.warn(
      "getDailyInitialData: LeetCode GraphQL prefetch failed",
      error,
    );
    return null;
  }
}
