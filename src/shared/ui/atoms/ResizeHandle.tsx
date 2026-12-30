import { Separator } from "react-resizable-panels";

import styles from "../templates/panels.module.css";

export function ResizeHandle({ id }: { id?: string }) {
  return (
    <Separator id={id} className={styles.handle}>
      <span aria-hidden="true" />
    </Separator>
  );
}
