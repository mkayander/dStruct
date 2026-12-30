"use client";
import { useSession } from "next-auth/react";
import Link from "next/link";
import React from "react";

import { LeetCodeStats } from "#/features/profile/ui/LeetCodeStats";
import { UserSettings } from "#/features/profile/ui/UserSettings";
import { useGetUserProfileQuery } from "#/graphql/generated";
import { useI18nContext } from "#/shared/hooks";
import { useProfileUserId } from "#/shared/hooks/useProfileUserId";
import ui from "#/shared/ui/studio/controls.module.css";

import styles from "./profile.module.css";

/** Profile dashboard content. Shared by Pages `/profile/[userId]` and App pilot. */
export const ProfilePageView: React.FC = () => {
  const { LL } = useI18nContext();
  const routeUserId = useProfileUserId();
  const session = useSession();
  const leetCodeUsername = session.data?.user.leetCodeUsername;
  const username = session.data?.user.name;

  const sessionUserId = session.data?.user?.id;
  const isOwnProfile = Boolean(
    routeUserId && sessionUserId && routeUserId === sessionUserId,
  );

  const userProfileQueryResult = useGetUserProfileQuery({
    variables: {
      username: leetCodeUsername || "",
    },
    skip: !isOwnProfile || !leetCodeUsername,
  });

  return (
    <div className={ui.theme + " " + styles.page}>
      {session.status === "loading" ? (
        <progress />
      ) : session.status !== "authenticated" ? (
        <div className={styles.intro}>
          <h1 data-testid="profile-auth-heading">
            {LL.HOME_AUTH_HEADLINE_SIGNED_OUT()}
          </h1>
          <p>{LL.HOME_AUTH_BODY_SIGNED_OUT()}</p>
          <p>{LL.HOME_AUTH_VISUALIZATION_NOTE()}</p>
        </div>
      ) : !sessionUserId ? (
        <p role="alert">{LL.HOME_PROFILE_LINK_UNAVAILABLE()}</p>
      ) : !isOwnProfile ? (
        <Link href={`/profile/${sessionUserId}`} className={ui.primary}>
          {LL.HOME_OPEN_PROFILE()}
        </Link>
      ) : (
        <>
          <h1>
            {LL.USER_DASHBOARD({
              name: leetCodeUsername || username || "User",
            })}
          </h1>
          <div className={styles.grid}>
            <UserSettings />
            <LeetCodeStats userProfile={userProfileQueryResult} />
          </div>
        </>
      )}
    </div>
  );
};
