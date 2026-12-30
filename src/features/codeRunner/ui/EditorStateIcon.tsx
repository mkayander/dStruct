import { useI18nContext } from "#/shared/hooks/useI18nContext";

import styles from "./editor.module.css";

export enum EditorState {
  INITIAL,
  PENDING_CHANGES,
  SAVED_ON_SERVER,
  LOCAL,
  MEMORY_ONLY,
}

type EditorStateIconProps = {
  state: EditorState;
  isLoading?: boolean;
};

export const EditorStateIcon: React.FC<EditorStateIconProps> = ({
  state,
  isLoading,
}) => {
  const { LL } = useI18nContext();

  if (!isLoading && state === EditorState.INITIAL) return null;
  const labels = {
    [EditorState.INITIAL]: "",
    [EditorState.PENDING_CHANGES]: LL.PENDING_CHANGES(),
    [EditorState.SAVED_ON_SERVER]: LL.SAVED_IN_THE_CLOUD(),
    [EditorState.LOCAL]: LL.DRAFT_SAVED_LOCALLY(),
    [EditorState.MEMORY_ONLY]: LL.DRAFT_MEMORY_ONLY(),
  };
  const label = isLoading ? LL.SYNCING_WITH_SERVER() : labels[state];
  const pending = isLoading || state === EditorState.PENDING_CHANGES;
  const warning = state === EditorState.MEMORY_ONLY;
  return (
    <span className={styles.state} title={label} data-warning={warning}>
      <svg
        role="img"
        aria-label={label}
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path
          d={
            pending
              ? "M12 7v5l3 2"
              : warning
                ? "M12 7v5m0 4h.01"
                : "m8 12 3 3 5-6"
          }
        />
      </svg>
    </span>
  );
};
