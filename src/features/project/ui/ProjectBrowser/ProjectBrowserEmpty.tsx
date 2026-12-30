import React from "react";

import { useI18nContext } from "#/shared/hooks";

import styles from "./browser.module.css";

type ProjectBrowserEmptyProps = {
  searchQuery?: string;
  hasFilters?: boolean;
};

export const ProjectBrowserEmpty: React.FC<ProjectBrowserEmptyProps> = ({
  searchQuery,
  hasFilters,
}) => {
  const { LL } = useI18nContext();

  const getMessage = () => {
    if (searchQuery) {
      return LL.NO_PROJECTS_FOUND_FOR_SEARCH({ query: searchQuery });
    }
    if (hasFilters) {
      return LL.NO_PROJECTS_MATCH_FILTERS();
    }
    return LL.NO_PROJECTS_FOUND();
  };

  return (
    <p role="status" className={styles.empty}>
      {getMessage()}
    </p>
  );
};
