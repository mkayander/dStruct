import Image from "next/image";
import React from "react";

import { categoryLabels } from "#/entities/category/model/categoryLabels";
import { difficultyLabels } from "#/entities/difficulty/model/difficultyLabels";
import type { RouterOutputs } from "#/shared/api";
import { getImageUrl } from "#/shared/lib";
import { NewLabel } from "#/shared/ui/atoms/NewLabel";

import styles from "./browser.module.css";

// Support both allBrief and browseProjects types (they have compatible structures)
type ProjectBrief =
  | RouterOutputs["project"]["allBrief"][number]
  | RouterOutputs["project"]["browseProjects"]["projects"][number];

type ProjectBrowserItemProps = {
  project: ProjectBrief;
  isSelected: boolean;
  hideCategory?: boolean;
  onClick: () => void;
};

const ProjectBrowserItemComponent: React.FC<ProjectBrowserItemProps> = ({
  project,
  isSelected,
  hideCategory,
  onClick,
}) => {
  return (
    <button
      type="button"
      className={styles.item}
      onClick={onClick}
      aria-current={isSelected ? "true" : undefined}
      aria-label={`Select project ${project.title}`}
      aria-description={
        project.difficulty ? difficultyLabels[project.difficulty] : undefined
      }
    >
      <span className={styles.title}>
        <strong title={project.title}>{project.title}</strong>
        {!hideCategory && <small>{categoryLabels[project.category]}</small>}
      </span>
      {project.isNew && <NewLabel createdAt={project.createdAt} />}
      {project.difficulty && (
        <small data-level={project.difficulty}>
          {difficultyLabels[project.difficulty]}
        </small>
      )}
      {project.author?.bucketImage && (
        <Image
          unoptimized
          src={getImageUrl(project.author.bucketImage)}
          alt={`${project.author.name} avatar`}
          width={26}
          height={26}
        />
      )}
    </button>
  );
};
export const ProjectBrowserItem = React.memo(ProjectBrowserItemComponent);
