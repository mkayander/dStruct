import Image from "next/image";

import { getDifficultyColor } from "#/entities/difficulty/lib/getDifficultyColor";
import { difficultyLabels } from "#/entities/difficulty/model/difficultyLabels";
import type { RouterOutputs } from "#/shared/api";
import { getImageUrl } from "#/shared/lib";
import { NewLabel } from "#/shared/ui/atoms/NewLabel";
import { ProblemLinkButton } from "#/shared/ui/atoms/ProblemLinkButton";

import styles from "./project.module.css";

export type ProjectInfoProps = {
  project?: RouterOutputs["project"]["getBySlug"];
};

export const ProjectInfo: React.FC<ProjectInfoProps> = ({ project }) => {
  if (!project) return null;
  return (
    <div className={styles.info}>
      <strong title={project.title}>{project.title}</strong>
      {project.isNew && <NewLabel createdAt={project.createdAt} />}
      {project.lcLink && <ProblemLinkButton problemLink={project.lcLink} />}
      {project.difficulty && (
        <small style={{ color: getDifficultyColor(project.difficulty) }}>
          {difficultyLabels[project.difficulty]}
        </small>
      )}
      {project.author?.bucketImage && (
        <Image
          unoptimized
          width={24}
          height={24}
          src={getImageUrl(project.author.bucketImage)}
          alt={`${project.author.name} avatar`}
        />
      )}
    </div>
  );
};
