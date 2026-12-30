import { PLAYGROUND_DESKTOP_APP_BAR_HEIGHT } from "#/features/appBar/constants";

import styles from "../panels.module.css";

export function SplitPanelsLayoutSkeleton() {
  return (
    <main
      className={styles.split + " " + styles.columns}
      aria-busy="true"
      style={{ height: `calc(100vh - ${PLAYGROUND_DESKTOP_APP_BAR_HEIGHT}px)` }}
    >
      <div className={styles.column} style={{ flex: "0 0 60%" }}>
        <div className={styles.placeholder} style={{ flex: "0 0 15%" }} />
        <div className={styles.placeholder} style={{ flex: 1 }} />
      </div>
      <div className={styles.column} style={{ flex: 1 }}>
        <div className={styles.placeholder} style={{ flex: 1 }} />
        <div className={styles.placeholder} style={{ flex: "0 0 30%" }} />
      </div>
    </main>
  );
}
