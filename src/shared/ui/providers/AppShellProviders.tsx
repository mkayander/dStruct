"use client";

import { useSession } from "next-auth/react";
import React, { type ReactNode } from "react";

import { TrpcProvider } from "#/shared/trpc/TrpcProvider";
import { SnackbarProvider } from "#/shared/ui/providers/ClientSnackbarProvider";
import { ReduxProvider } from "#/store/provider";

type AppShellProvidersProps = {
  children: ReactNode;
};

/**
 * Base client providers for all App Router layouts.
 * Apollo mounts per-route via {@link ApolloHydrationProvider} on daily/profile pages.
 * A changed viewer must never inherit a previous session's queries or UI state.
 */
export const AppShellProviders: React.FC<AppShellProvidersProps> = ({
  children,
}) => {
  const { data } = useSession();
  return (
    <TrpcProvider key={data?.user.id ?? "anonymous"}>
      <ReduxProvider>
        <SnackbarProvider>{children}</SnackbarProvider>
      </ReduxProvider>
    </TrpcProvider>
  );
};
