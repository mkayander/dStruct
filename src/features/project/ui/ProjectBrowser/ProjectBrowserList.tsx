import React, { useCallback, useMemo } from "react";
import { Virtuoso } from "react-virtuoso";

import type { RouterOutputs } from "#/shared/api";
import { useMobileLayout } from "#/shared/hooks/useMobileLayout";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

import {
  projectBrowserSlice,
  selectCurrentPage,
  selectHasMore,
} from "../../model/projectBrowserSlice";
import styles from "./browser.module.css";
import { useProjectBrowserContext } from "./ProjectBrowserContext";
import { ProjectBrowserEmpty } from "./ProjectBrowserEmpty";
import { ProjectBrowserItem } from "./ProjectBrowserItem";
import { ProjectBrowserItemSkeleton } from "./ProjectBrowserItemSkeleton";

type ProjectBrief =
  RouterOutputs["project"]["browseProjects"]["projects"][number];

type ProjectBrowserListProps = {
  projects: ProjectBrief[] | undefined;
  isLoading: boolean;
  selectedProjectSlug?: string;
  onSelectProject: (slug: string) => void;
};

// Skeletons are fixed. Measure results so wrapped titles cannot overlap the next row.
const ITEM_HEIGHT = 76;

// Space after last item when bottom nav bar overlaps (mobile playground)
const BOTTOM_SPACER_HEIGHT = "calc(38px + env(safe-area-inset-bottom, 0px))";

export const ProjectBrowserList: React.FC<ProjectBrowserListProps> = ({
  projects,
  isLoading,
  selectedProjectSlug,
  onSelectProject,
}) => {
  const dispatch = useAppDispatch();
  const isMobile = useMobileLayout();
  const {
    searchQuery,
    selectedCategories,
    selectedDifficulties,
    showOnlyNew,
    showOnlyMine,
  } = useProjectBrowserContext();
  const currentPage = useAppSelector(selectCurrentPage);
  const hasMoreData = useAppSelector(selectHasMore);

  // Projects are already filtered and sorted server-side
  const displayedProjects = projects ?? [];

  // Handle infinite scroll - load next page when reaching the end
  const handleEndReached = useCallback(() => {
    if (hasMoreData && !isLoading) {
      dispatch(projectBrowserSlice.actions.setCurrentPage(currentPage + 1));
    }
  }, [hasMoreData, isLoading, currentPage, dispatch]);

  // Memoize item renderer to prevent unnecessary re-renders
  // Use a stable callback map to prevent onClick recreation
  const itemContent = useCallback(
    (_index: number, project: ProjectBrief) => {
      const handleClick = () => onSelectProject(project.slug);
      return (
        <div role="listitem" className={styles.entry}>
          <ProjectBrowserItem
            project={project}
            hideCategory={selectedCategories.length === 1}
            isSelected={project.slug === selectedProjectSlug}
            onClick={handleClick}
          />
        </div>
      );
    },
    [selectedProjectSlug, onSelectProject, selectedCategories.length],
  );

  // Footer: loading indicator + blank spacer for nav bar overlap (mobile)
  const Footer = useMemo(
    () => (
      <>
        {isLoading && hasMoreData && <progress />}
        {isMobile && (
          <div style={{ height: BOTTOM_SPACER_HEIGHT }} aria-hidden />
        )}
      </>
    ),
    [isLoading, hasMoreData, isMobile],
  );

  const components = useMemo(
    () => ({
      Footer: () => Footer,
    }),
    [Footer],
  );

  // Only show skeleton list on initial load (when no projects yet)
  // During pagination, show the list with footer loading indicator
  const isInitialLoad = isLoading && displayedProjects.length === 0;

  // Skeleton item renderer for initial load
  const skeletonItemContent = useCallback(
    (_index: number) => (
      <div role="listitem" className={styles.entry}>
        <ProjectBrowserItemSkeleton />
      </div>
    ),
    [],
  );

  if (isInitialLoad) {
    // Show skeleton list during initial load
    // Estimate ~10 items visible at once (adjust based on viewport)
    const skeletonCount = 10;
    return (
      <div
        role="list"
        className={styles.list}
        aria-live="polite"
        aria-busy={true}
      >
        <Virtuoso
          data={Array.from({ length: skeletonCount }, (_, index) => index)}
          totalCount={skeletonCount}
          itemContent={skeletonItemContent}
          fixedItemHeight={ITEM_HEIGHT}
          style={{ height: "100%", width: "100%" }}
          components={{
            Footer: () =>
              isMobile ? (
                <div style={{ height: BOTTOM_SPACER_HEIGHT }} aria-hidden />
              ) : null,
          }}
        />
      </div>
    );
  }

  if (!isLoading && displayedProjects.length === 0) {
    const hasFilters =
      searchQuery.trim().length > 0 ||
      selectedCategories.length > 0 ||
      selectedDifficulties.length > 0 ||
      showOnlyNew ||
      showOnlyMine;
    return (
      <ProjectBrowserEmpty searchQuery={searchQuery} hasFilters={hasFilters} />
    );
  }

  return (
    <div
      role="list"
      className={styles.list}
      aria-live="polite"
      aria-busy={isLoading}
    >
      <Virtuoso
        data={displayedProjects}
        totalCount={displayedProjects.length}
        itemContent={itemContent}
        endReached={handleEndReached}
        defaultItemHeight={ITEM_HEIGHT}
        style={{ height: "100%", width: "100%" }}
        components={components}
      />
    </div>
  );
};
