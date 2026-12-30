import React, { useMemo, useState } from "react";

import { categoryLabels } from "#/entities/category/model/categoryLabels";
import type { ProjectCategory } from "#/server/db/generated/enums";
import type { RouterOutputs } from "#/shared/api";
import { useI18nContext } from "#/shared/hooks";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import styles from "./browser.module.css";
import { useProjectBrowserContext } from "./ProjectBrowserContext";

type ProjectBrief = RouterOutputs["project"]["allBrief"][number];

type ProjectBrowserCategoryBarProps = {
  projects: ProjectBrief[] | undefined;
};

export const ProjectBrowserCategoryBar: React.FC<
  ProjectBrowserCategoryBarProps
> = ({ projects }) => {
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

  if (!sortedCategories.length) return null;
  return (
    <section
      className={ui.theme + " " + styles.categories}
      aria-label="Category filters"
    >
      <div className={styles.options}>
        <Control
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
        >
          {LL.SORT_CATEGORY()} ·{" "}
          {selectedCategories.length
            ? selectedCategories.map((key) => categoryLabels[key]).join(", ")
            : sortedCategories.length}
          <Glyph name="chevron" />
        </Control>
        {selectedCategories.length > 0 && (
          <Control onClick={() => setSelectedCategories([])}>
            {LL.SORT_CATEGORY()} ×
          </Control>
        )}
      </div>
      {isExpanded && (
        <div className={styles.options}>
          {sortedCategories.map((category) => {
            const count = categoryCounts.get(category) || 0;
            const label = categoryLabels[category] ?? String(category);
            return (
              <Control
                key={category}
                aria-label={`Filter by ${label} category, ${count} projects`}
                aria-pressed={selectedCategories.includes(category)}
                onClick={() => handleCategoryClick(category)}
              >
                {label} · {count}
              </Control>
            );
          })}
        </div>
      )}
    </section>
  );
};
