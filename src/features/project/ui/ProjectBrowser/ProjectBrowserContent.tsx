import { Box } from "@mui/material";
import React, { useRef } from "react";

import { practice, practiceSlug } from "#/features/studio/practice";
import { usePlaygroundSlugs } from "#/shared/hooks";
import { useAppSelector } from "#/store/hooks";

import { useBrowseProjects } from "../../hooks/useBrowseProjects";
import { selectAccumulatedProjects } from "../../model/projectBrowserSlice";
import styles from "./practice.module.css";
import { ProjectBrowserCategoryBar } from "./ProjectBrowserCategoryBar";
import { useProjectBrowserContext } from "./ProjectBrowserContext";
import { ProjectBrowserHeader } from "./ProjectBrowserHeader";
import { ProjectBrowserList } from "./ProjectBrowserList";

type ProjectBrowserContentProps = {
  onSelectProject: (slug: string) => void;
  /** Optional ref for search input (e.g. for keyboard focus from parent) */
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
};

/**
 * Shared browse content: category bar, search/filters header, and project list.
 * Used by both ProjectBrowser (drawer) and MobileBrowseView.
 */
export const ProjectBrowserContent: React.FC<ProjectBrowserContentProps> = ({
  onSelectProject,
  searchInputRef: searchInputRefProp,
}) => {
  const {
    searchQuery,
    setSearchQuery,
    showOnlyMine,
    showOnlyNew,
    selectedCategories,
    selectedDifficulties,
  } = useProjectBrowserContext();
  const term = searchQuery.trim().toLowerCase();
  const suggested =
    term.length >= 3 &&
    !showOnlyMine &&
    !showOnlyNew &&
    !selectedCategories.length &&
    !selectedDifficulties.length
      ? practice
          .filter((item) => item.title.toLowerCase().includes(term))
          .slice(0, 2)
      : [];
  const { allBrief, browseProjects, isCurrentFilter } = useBrowseProjects();
  const accumulatedProjects = useAppSelector(selectAccumulatedProjects);
  const { projectSlug = "" } = usePlaygroundSlugs();
  const internalSearchRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = searchInputRefProp ?? internalSearchRef;

  return (
    <>
      <ProjectBrowserHeader
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchInputRef={searchInputRef}
      />
      <ProjectBrowserCategoryBar projects={allBrief.data} />
      {suggested.length > 0 && (
        <div className={styles.practice}>
          {suggested.map((item) => (
            <button
              type="button"
              key={item.slug}
              onClick={() => onSelectProject(practiceSlug(item.slug))}
            >
              {item.title}
              <small>3 cases</small>
            </button>
          ))}
        </div>
      )}
      <Box sx={{ flex: 1, overflow: "hidden" }}>
        <ProjectBrowserList
          projects={isCurrentFilter ? accumulatedProjects : undefined}
          isLoading={!isCurrentFilter || browseProjects.isLoading}
          selectedProjectSlug={projectSlug}
          onSelectProject={onSelectProject}
        />
      </Box>
    </>
  );
};
