import { deleteCookie, setCookie } from "cookies-next";
import { useFormik } from "formik";
import { useSession } from "next-auth/react";
import React from "react";

import {
  useGetUserProfileLazyQuery,
  useGlobalDataLazyQuery,
} from "#/graphql/generated";
import { api } from "#/shared/api";
import { useI18nContext } from "#/shared/hooks";
import { Field } from "#/shared/ui/molecules/Field";
import { useSnackbar } from "#/shared/ui/providers/ClientSnackbarProvider";
import { Control } from "#/shared/ui/studio/Controls";
import { DataSection } from "#/shared/ui/templates/DataSection";

import styles from "./profile.module.css";

export const UserSettings: React.FC = () => {
  const { LL } = useI18nContext();
  const session = useSession();
  const { enqueueSnackbar } = useSnackbar();

  const [getUserProfile, { loading: gqlLoading }] =
    useGetUserProfileLazyQuery();

  const userId = session.data?.user.id;

  const {
    data: user,
    isLoading,
    refetch,
  } = api.user.getById.useQuery(userId ?? "", {
    enabled: Boolean(userId),
  });

  const trpcUtils = api.useUtils();

  const linkUser = api.leetcode.linkUser.useMutation();
  const unlinkUser = api.leetcode.unlinkUser.useMutation();

  const loading = Boolean(
    userId &&
    (gqlLoading || linkUser.isPending || unlinkUser.isPending || isLoading),
  );

  const handleLinkedUserReset = async () => {
    try {
      await unlinkUser.mutateAsync();
      deleteCookie("LEETCODE_SESSION");
    } catch (error) {
      if (error instanceof Error)
        enqueueSnackbar(error.message, { variant: "error" });
      return;
    }
    await trpcUtils.user.getById.invalidate(userId);
    await refetch();
  };

  const [getGlobalData] = useGlobalDataLazyQuery();

  const formik = useFormik({
    initialValues: {
      username: "",
      token: "",
    },
    validate: async (values) => {
      const errors: { username?: string; token?: string } = {};
      if (!values.username) {
        errors.username = "Required";
      }
      return errors;
    },
    onSubmit: async ({ username, token }, { setErrors }) => {
      try {
        setCookie("LEETCODE_SESSION", token);

        const { data: globalData } = await getGlobalData();

        const extUsername = globalData?.userStatus.username;

        if (!extUsername) {
          setErrors({ token: "Invalid token!" });
          deleteCookie("LEETCODE_SESSION");
          return;
        }

        if (extUsername !== username) {
          setErrors({
            username: "Username does not match the token!",
          });
          deleteCookie("LEETCODE_SESSION");
          return;
        }

        const { data } = await getUserProfile({
          variables: { username: username },
        });

        if (!data?.matchedUser) {
          deleteCookie("LEETCODE_SESSION");
          setErrors({ username: "No user with given username found!" });
          return;
        }

        const { userAvatar } = data.matchedUser.profile;

        await linkUser.mutateAsync({
          username,
          userAvatar: userAvatar || "none",
          token,
        });
      } catch (error) {
        deleteCookie("LEETCODE_SESSION");
        if (error instanceof Error) setErrors({ token: error.message });
        return;
      }
      enqueueSnackbar("User linked successfully! 🔗", {
        variant: "success",
      });

      await trpcUtils.user.getById.invalidate(userId);
      await refetch();
    },
  });

  return (
    <DataSection title={LL.USER_SETTINGS()} isLoading={isLoading}>
      {user?.leetCodeUsername ? (
        <div className={styles.form}>
          <span>{LL.YOUR_LEETCODE_ACCOUNT_NAME()}</span>
          <strong>{user.leetCodeUsername}</strong>
          <Control disabled={loading} onClick={handleLinkedUserReset}>
            {LL.RESET()}
          </Control>
        </div>
      ) : (
        <form className={styles.form} onSubmit={formik.handleSubmit}>
          <Field
            name="username"
            label={LL.USERNAME()}
            autoComplete="username"
            required
            onChange={formik.handleChange}
            value={formik.values.username}
            error={Boolean(formik.errors.username)}
            helperText={formik.errors.username}
          />
          <Field
            name="token"
            label={LL.TOKEN()}
            required
            type="password"
            autoComplete="off"
            onChange={formik.handleChange}
            value={formik.values.token}
            error={Boolean(formik.errors.token)}
            helperText={formik.errors.token}
          />
          <Control
            type="submit"
            data-primary="true"
            disabled={formik.isSubmitting || loading}
          >
            {LL.SUBMIT()}
          </Control>
        </form>
      )}
    </DataSection>
  );
};
