import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import { alpha, Box, Button, Chip, useTheme } from "@mui/material";
import React, { useMemo, useState } from "react";

import { categoryLabels } from "#/entities/category/model/categoryLabels";
import type { ProjectCategory } from "#/server/db/generated/enums";
import type { RouterOutputs } from "#/shared/api";
import { useI18nContext } from "#/shared/hooks";

import { useProjectBrowserContext } from "./ProjectBrowserContext";

type ProjectBrief = RouterOutputs["project"]["allBrief"][number];

type ProjectBrowserCategoryBarProps = {
  projects: ProjectBrief[] | undefined;
};

export const ProjectBrowserCategoryBar: React.FC<
  ProjectBrowserCategoryBarProps
> = ({ projects }) => {
  const theme = useTheme();
  const { LL } = useI18nContext();
  const { selectedCategories, setSelectedCategories } =
    useProjectBrowserContext();
  const [isExpanded, setIsExpanded] = useState(false);

  // Calculate category counts
  const categoryCounts = useMemo(() => {
    if (!projects) return new Map<ProjectCategory, number>();

    const counts = new Map<ProjectCategory, number>();
    for (const project of projects) {
      const currentCount = counts.get(project.category) || 0;
      counts.set(project.category, currentCount + 1);
    }
    return counts;
  }, [projects]);

  // Get all categories sorted by count (descending) then alphabetically
  const sortedCategories = useMemo(() => {
    const allCategories = Array.from(categoryCounts.keys());
    return allCategories.sort((categoryLeft, categoryRight) => {
      const countLeft = categoryCounts.get(categoryLeft) || 0;
      const countRight = categoryCounts.get(categoryRight) || 0;
      if (countLeft !== countRight) {
        return countRight - countLeft; // Descending by count
      }
      return categoryLabels[categoryLeft].localeCompare(
        categoryLabels[categoryRight],
      ); // Alphabetical
    });
  }, [categoryCounts]);

  const handleCategoryClick = (category: ProjectCategory) => {
    const isSelected = selectedCategories.includes(category);
    if (isSelected) {
      // Remove category from selection
      setSelectedCategories(
        selectedCategories.filter(
          (selectedCategory) => selectedCategory !== category,
        ),
      );
    } else {
      // Add category to selection
      setSelectedCategories([...selectedCategories, category]);
    }
  };

  const handleKeyDown = (
    ev: React.KeyboardEvent,
    category: ProjectCategory,
  ) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      handleCategoryClick(category);
    }
  };

  if (sortedCategories.length === 0) {
    return null;
  }

  return (
    <Box
      sx={{
        borderBottom: 1,
        borderColor: "divider",
      }}
      role="region"
      aria-label="Category filters"
    >
      <Box
        sx={{
          px: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Button
          onClick={() => setIsExpanded(!isExpanded)}
          endIcon={isExpanded ? <ExpandLess /> : <ExpandMore />}
          aria-expanded={isExpanded}
          sx={{ minHeight: 44, textTransform: "none" }}
        >
          {LL.SORT_CATEGORY()} ·{" "}
          {selectedCategories.length
            ? selectedCategories.map((key) => categoryLabels[key]).join(", ")
            : sortedCategories.length}
        </Button>
        {selectedCategories.length > 0 && (
          <Button onClick={() => setSelectedCategories([])}>
            {LL.SORT_CATEGORY()} ×
          </Button>
        )}
      </Box>
      {isExpanded && (
        <Box
          sx={{
            px: 2,
            pb: 2,
            display: "flex",
            flexWrap: "wrap",
            gap: 1,
            maxHeight: "24dvh",
            overflowY: "auto",
          }}
        >
          {sortedCategories.map((category) => {
            const count = categoryCounts.get(category) || 0;
            const isSelected = selectedCategories.includes(category);
            const label = categoryLabels[category] ?? String(category);

            return (
              <Chip
                key={category}
                label={`${label}: ${count}`}
                onClick={() => handleCategoryClick(category)}
                onKeyDown={(ev) => handleKeyDown(ev, category)}
                variant="filled"
                sx={{
                  cursor: "pointer",
                  backgroundColor: isSelected
                    ? theme.palette.info.main
                    : alpha(theme.palette.info.main, 0.12),
                  color: isSelected
                    ? theme.palette.common.white
                    : theme.palette.secondary.main,
                  border: `1px solid ${
                    isSelected
                      ? theme.palette.info.main
                      : alpha(theme.palette.secondary.main, 0.24)
                  }`,
                  "&:hover": {
                    backgroundColor: isSelected
                      ? alpha(theme.palette.info.main, 0.88)
                      : alpha(theme.palette.info.main, 0.2),
                  },
                  "&:focus-visible": {
                    outline: "2px solid",
                    outlineColor: "primary.main",
                    outlineOffset: 2,
                  },
                }}
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={`Filter by ${label} category, ${count} projects`}
              />
            );
          })}
        </Box>
      )}
    </Box>
  );
};
