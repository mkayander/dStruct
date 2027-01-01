"use client";
import dynamic from "next/dynamic";

import styles from "./mission.module.css";

function MazeSkeleton() {
  return (
    <div className={styles.shell} role="status" aria-label="Loading maze">
      <section aria-hidden="true">
        <div className={styles.row}>
          <div className={styles.stub} style={{ width: "38%" }} />
          <div className={styles.stub} style={{ width: 44 }} />
          <div
            className={styles.stub}
            style={{ width: 44, marginLeft: "auto" }}
          />
        </div>
        <div className={styles.track}>
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className={styles.stub} />
          ))}
        </div>
        <div className={styles.heading}>
          <div className={styles.stub} style={{ width: "52%", height: 24 }} />
          <div className={styles.stub} style={{ width: "22%", height: 12 }} />
        </div>
        <p>
          <span className={styles.line} />
        </p>
        <div className={styles.solver} />
        <div className={styles.stub} />
        <div className={styles.extra}>
          <span className={styles.line} />
          <span className={styles.line} />
        </div>
      </section>
      <section aria-hidden="true">
        <div className={styles.row}>
          <span className={styles.line} />
        </div>
        <div className={styles.stage}>
          <div className={styles.row} />
          <div className={styles.viewport} />
        </div>
        <div className={styles.playback} />
      </section>
      <div className={styles.brief} aria-hidden="true">
        <div className={styles.row}>
          <span className={styles.line} />
        </div>
        <span className={styles.line} />
        <span className={styles.line} />
      </div>
    </div>
  );
}

export const Mission = dynamic(
  () => import("./Mission").then((module) => module.Mission),
  { ssr: false, loading: MazeSkeleton },
);
