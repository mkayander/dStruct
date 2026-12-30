import React from "react";

import { difficultyLabels } from "#/entities/difficulty/model/difficultyLabels";
import { ProjectDifficulty } from "#/server/db/generated/enums";
import { useI18nContext } from "#/shared/hooks";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import { Modal } from "#/shared/ui/studio/Modal";

import styles from "./browser.module.css";
import { useProjectBrowserContext } from "./ProjectBrowserContext";

type ProjectBrowserFiltersProps = {
  open: boolean;
  onClose: () => void;
};

export const ProjectBrowserFilters: React.FC<ProjectBrowserFiltersProps> = ({
  open,
  onClose,
}) => {
  const { LL } = useI18nContext();

  const {
    viewerId,
    showOnlyMine,
    setShowOnlyMine,
    selectedDifficulties,
    showOnlyNew,
    setSelectedDifficulties,
    setShowOnlyNew,
    resetFilters,
  } = useProjectBrowserContext();

  return (
    <Modal open={open} onClose={onClose} title={LL.FILTERS()}>
      <Control
        className={styles.close}
        aria-label="Close filters"
        onClick={onClose}
      >
        <Glyph name="close" />
      </Control>
      <div>{LL.FILTER_BY_DIFFICULTY()}</div>
      <div
        className={styles.options}
        role="group"
        aria-label="Difficulty filter"
      >
        {Object.values(ProjectDifficulty).map((difficulty) => {
          const selected = selectedDifficulties.includes(difficulty);
          return (
            <Control
              key={difficulty}
              aria-pressed={selected}
              aria-label={
                "Filter by " + difficultyLabels[difficulty] + " difficulty"
              }
              onClick={() =>
                setSelectedDifficulties(
                  selected
                    ? selectedDifficulties.filter(
                        (value) => value !== difficulty,
                      )
                    : [...selectedDifficulties, difficulty],
                )
              }
            >
              {difficultyLabels[difficulty]}
            </Control>
          );
        })}
      </div>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={showOnlyNew}
          onChange={(event) => setShowOnlyNew(event.target.checked)}
        />{" "}
        {LL.SHOW_ONLY_NEW()}
      </label>
      {viewerId && (
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={showOnlyMine}
            onChange={(event) => setShowOnlyMine(event.target.checked)}
          />{" "}
          {LL.SHOW_ONLY_MINE()}
        </label>
      )}
      {(selectedDifficulties.length > 0 || showOnlyNew || showOnlyMine) && (
        <Control onClick={() => resetFilters()}>
          {LL.CLEAR_ALL_FILTERS()}
        </Control>
      )}
    </Modal>
  );
};
