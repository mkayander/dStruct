"use client";

import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";
import { getQueryKey } from "@trpc/react-query";
import { useSession } from "next-auth/react";
import React, {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
} from "react";

import {
  type PackedPlaygroundData,
  unpackPlaygroundData,
} from "#/features/playground/lib/playgroundHydration";
import type { PlaygroundInitialData } from "#/server/playground/getPlaygroundInitialData";
import { api } from "#/shared/api";

const PlaygroundInitialDataContext =
  createContext<PlaygroundInitialData | null>(null);

type PlaygroundInitialDataProviderProps = {
  initialData: PackedPlaygroundData;
  viewerId: string | null;
  fetchedAt: number;
  children: ReactNode;
};

// Seed all observers before the split panels mount, regardless of panel order.
function hydratedState(data: PlaygroundInitialData, updatedAt: number) {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  const { projectBySlug, caseBySlug, solutionBySlug, allBrief } = data;
  client.setQueryData(
    getQueryKey(api.project.allBrief, undefined, "query"),
    allBrief,
    { updatedAt },
  );
  if (projectBySlug) {
    const projectId = projectBySlug.id;
    client.setQueryData(
      getQueryKey(api.project.getBySlug, projectBySlug.slug, "query"),
      projectBySlug,
      { updatedAt },
    );
    if (caseBySlug?.projectId === projectId)
      client.setQueryData(
        getQueryKey(
          api.project.getCaseBySlug,
          { projectId, slug: caseBySlug.slug },
          "query",
        ),
        caseBySlug,
        { updatedAt },
      );
    if (solutionBySlug?.projectId === projectId)
      client.setQueryData(
        getQueryKey(
          api.project.getSolutionBySlug,
          { projectId, slug: solutionBySlug.slug },
          "query",
        ),
        solutionBySlug,
        { updatedAt },
      );
  }
  return dehydrate(client);
}

export const PlaygroundInitialDataProvider: React.FC<
  PlaygroundInitialDataProviderProps
> = ({ initialData, viewerId, fetchedAt, children }) => {
  const { data } = useSession();
  const currentViewer = data?.user.id ?? null;
  const visible = useMemo(
    () =>
      currentViewer === viewerId ? unpackPlaygroundData(initialData) : null,
    [currentViewer, viewerId, initialData],
  );
  const state = useMemo(
    () => (visible ? hydratedState(visible, fetchedAt) : undefined),
    [visible, fetchedAt],
  );
  return (
    <PlaygroundInitialDataContext.Provider value={visible}>
      <HydrationBoundary state={state}>{children}</HydrationBoundary>
    </PlaygroundInitialDataContext.Provider>
  );
};

export const usePlaygroundInitialData = (): PlaygroundInitialData | null =>
  useContext(PlaygroundInitialDataContext);
