"use client";
import dynamic from "next/dynamic";
import { createContext, useContext, useSyncExternalStore } from "react";
import type { ComponentProps } from "react";

import { DownloadNotice } from "./DownloadNotice";
import { starter } from "./firstMove";
import { progress } from "./levels";
import styles from "./mission.module.css";
import { load, preference, preferredLanguage, progressKey } from "./preference";
import { TaskDetails, TaskHeading, WaterTimeline } from "./Task";

type Props = ComponentProps<typeof LoadedMission>;
const MissionContext = createContext<Pick<Props, "viewer" | "languages">>({
  viewer: null,
  languages: [],
});
function subscribe(refresh: () => void) {
  window.addEventListener(preference, refresh);
  return () => window.removeEventListener(preference, refresh);
}

function MazeSkeleton() {
  const { languages, viewer } = useContext(MissionContext);
  const level = useSyncExternalStore(
    subscribe,
    () => progress(load(progressKey(viewer))).level,
    () => 0,
  );
  const guide = useSyncExternalStore(
    subscribe,
    () => {
      if (level !== 0) return false;
      const language = preferredLanguage();
      const draft = load(
        "dstruct:pip:v1:" + JSON.stringify([viewer, language]),
      );
      return draft === null || draft === starter[language];
    },
    () => true,
  );
  const downloadOnly = useSyncExternalStore(
    subscribe,
    () => !languages.includes(preferredLanguage()),
    () => !languages.includes("javascript"),
  );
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
        <TaskHeading level={level} />
        <div className={styles.solver} />
        {downloadOnly && <DownloadNotice />}
        <div className={styles.actions}>
          <div className={styles.stub} />
          <div className={styles.stub} />
          <div className={styles.stub} />
        </div>
        {guide && (
          <div className={styles.row} data-testid="pip-first-move">
            <span className={styles.line} />
          </div>
        )}
        <details inert>
          <summary>Example input</summary>
        </details>
        <details inert>
          <summary>Hint</summary>
        </details>
      </section>
      <section aria-hidden="true">
        <div className={styles.row}>
          <span className={styles.line} />
        </div>
        <div className={styles.stage}>
          <div className={styles.row} />
          <div className={styles.viewport} />
        </div>
        {level >= 6 && <WaterTimeline level={level} time={0} />}
        <div className={styles.playback} />
      </section>
      <div className={styles.brief} aria-hidden="true">
        <TaskDetails level={level} />
      </div>
    </div>
  );
}

const LoadedMission = dynamic(
  () => import("./Mission").then((module) => module.Mission),
  { ssr: false, loading: MazeSkeleton },
);

export function Mission(props: Props) {
  return (
    <MissionContext value={props}>
      <LoadedMission {...props} />
    </MissionContext>
  );
}
