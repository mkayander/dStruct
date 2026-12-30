import React, { useState } from "react";

import { useI18nContext } from "#/shared/hooks";
import { DebouncedInput } from "#/shared/ui/molecules/DebouncedInput";
import { Control, Glyph, Select } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import styles from "./browser.module.css";
import { useProjectBrowserContext } from "./ProjectBrowserContext";
import { ProjectBrowserFilters } from "./ProjectBrowserFilters";

type ProjectBrowserHeaderProps = {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
};

type SortOption = {
  value: "title" | "difficulty" | "date" | "category";
  label: string;
  ascLabel: string;
  descLabel: string;
};

export const ProjectBrowserHeader: React.FC<ProjectBrowserHeaderProps> = ({
  searchValue,
  onSearchChange,
  searchInputRef,
}) => {
  const { LL } = useI18nContext();
  const {
    sortBy,
    sortOrder,
    setSort,
    selectedDifficulties,
    showOnlyNew,
    showOnlyMine,
  } = useProjectBrowserContext();
  const [filters, setFilters] = useState(false);
  const [revision, setRevision] = useState(0);
  const SORT_OPTIONS: SortOption[] = [
    {
      value: "title",
      label: LL.SORT_TITLE(),
      ascLabel: LL.SORT_TITLE_ASC(),
      descLabel: LL.SORT_TITLE_DESC(),
    },
    {
      value: "difficulty",
      label: LL.SORT_DIFFICULTY(),
      ascLabel: LL.SORT_DIFFICULTY_ASC(),
      descLabel: LL.SORT_DIFFICULTY_DESC(),
    },
    {
      value: "date",
      label: LL.SORT_DATE(),
      ascLabel: LL.SORT_DATE_ASC(),
      descLabel: LL.SORT_DATE_DESC(),
    },
    {
      value: "category",
      label: LL.SORT_CATEGORY(),
      ascLabel: LL.SORT_CATEGORY_ASC(),
      descLabel: LL.SORT_CATEGORY_DESC(),
    },
  ];

  const count =
    selectedDifficulties.length + Number(showOnlyMine) + Number(showOnlyNew);
  return (
    <div className={ui.theme + " " + styles.tools}>
      <DebouncedInput
        key={revision}
        ref={searchInputRef}
        name="search-project-browser"
        placeholder={LL.SEARCH_PROJECTS()}
        leading={<Glyph name="search" />}
        label={LL.SEARCH_PROJECTS()}
        value={searchValue}
        onChange={(value) => onSearchChange(value.trim())}
        timeout={200}
        suffix={
          <button
            type="button"
            className={styles.clear}
            aria-label="Clear search"
            onClick={() => {
              setRevision((value) => value + 1);
              onSearchChange("");
              requestAnimationFrame(() => searchInputRef?.current?.focus());
            }}
          >
            <Glyph name="close" />
          </button>
        }
      />
      <div className={styles.sort}>
        <Select
          aria-label={LL.SORT_BY()}
          value={sortBy + (sortOrder === "asc" ? "Asc" : "Desc")}
          onChange={(event) => setSort(event.target.value)}
        >
          {SORT_OPTIONS.map((option) => (
            <optgroup key={option.value} label={option.label}>
              <option value={option.value + "Asc"}>{option.ascLabel}</option>
              <option value={option.value + "Desc"}>{option.descLabel}</option>
            </optgroup>
          ))}
        </Select>
        <Control
          aria-label="Advanced filters"
          aria-haspopup="dialog"
          aria-expanded={filters}
          onClick={() => setFilters(true)}
        >
          <Glyph name="adjust" />
          {LL.FILTERS()}
          {count > 0 ? " · " + count : ""}
        </Control>
      </div>
      <ProjectBrowserFilters open={filters} onClose={() => setFilters(false)} />
    </div>
  );
};
