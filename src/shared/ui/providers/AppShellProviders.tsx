"use client";

import { useSession } from "next-auth/react";
import { SnackbarProvider } from "notistack";
import React, { type ReactNode } from "react";

import { TrpcProvider } from "#/shared/trpc/TrpcProvider";
import { SnackbarCloseButton } from "#/shared/ui/atoms/SnackbarCloseButton";
import { StateThemeProvider } from "#/shared/ui/providers/StateThemeProvider";
import { isSnackbarClosable } from "#/shared/ui/snackbarClosability";
import { ReduxProvider } from "#/store/provider";
import type { SsrDeviceType } from "#/themes";

type AppShellProvidersProps = {
  children: ReactNode;
  ssrDeviceType?: SsrDeviceType;
};

/**
 * Base client providers for all App Router layouts.
 * Apollo mounts per-route via {@link ApolloHydrationProvider} on daily/profile pages.
 * A changed viewer must never inherit a previous session's queries or UI state.
 */
export const AppShellProviders: React.FC<AppShellProvidersProps> = ({
  children,
  ssrDeviceType,
}) => {
  const { data } = useSession();
  return (
    <TrpcProvider key={data?.user.id ?? "anonymous"}>
      <ReduxProvider>
        <StateThemeProvider ssrDeviceType={ssrDeviceType}>
          <SnackbarProvider
            maxSnack={4}
            action={(snackbarKey) =>
              isSnackbarClosable(snackbarKey) ? (
                <SnackbarCloseButton snackbarKey={snackbarKey} />
              ) : null
            }
            classes={{
              containerAnchorOriginBottomLeft: "snackbar-mobile-bottom-margin",
              containerAnchorOriginBottomCenter:
                "snackbar-mobile-bottom-margin",
              containerAnchorOriginBottomRight: "snackbar-mobile-bottom-margin",
            }}
          >
            {children}
          </SnackbarProvider>
        </StateThemeProvider>
      </ReduxProvider>
    </TrpcProvider>
  );
};
