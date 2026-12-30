import { Control, Glyph } from "#/shared/ui/studio/Controls";

import styles from "./arguments.module.css";

export function AddArgumentButton({
  onClick,
  title,
}: {
  onClick: () => void;
  title: string;
}) {
  return (
    <Control
      className={styles.tool}
      onClick={onClick}
      title={title}
      aria-label={title}
    >
      <Glyph name="plus" />
    </Control>
  );
}
