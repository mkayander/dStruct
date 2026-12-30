import type { ProjectDifficulty } from "#/server/db/generated/enums";

export function getDifficultyColor(difficulty?: ProjectDifficulty | null) {
  return difficulty
    ? {
        EASY: "var(--ds-positive)",
        MEDIUM: "var(--ds-warning)",
        HARD: "var(--ds-negative)",
      }[difficulty]
    : "var(--ds-secondary)";
}
