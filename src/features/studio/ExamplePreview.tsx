"use client";
import { useSearchParams } from "next/navigation";
import { type ReactNode, useMemo, useState } from "react";

import { usePlaygroundInitialData } from "#/features/playground/context/PlaygroundInitialDataContext";
import { Control } from "#/shared/ui/studio/Controls";
import { useAppSelector } from "#/store/hooks";

import { readStep, scenes } from "./manifest";
import { recording } from "./recording";
import { Player } from "./Studio";
import styles from "./studio.module.css";

export function ExamplePreview({ children }: { children: ReactNode }) {
  const query = useSearchParams();
  const data = usePlaygroundInitialData();
  const scene = scenes.find(
    (item) =>
      item.id === query.get("demo") &&
      data?.projectBySlug?.id === "studio:" + item.id,
  );
  const length = useMemo(
    () => (scene ? recording(scene).steps.length : 0),
    [scene],
  );
  const hasRun = useAppSelector(
    (state) => state.callstack.isReady || state.callstack.error !== null,
  );
  const [dismissed, setDismissed] = useState(false);
  if (
    !scene ||
    hasRun ||
    dismissed ||
    data?.caseBySlug?.slug !== "case-1" ||
    data.solutionBySlug?.slug !== "solution-1"
  )
    return children;
  const initial = readStep(query.get("step"), length);
  return (
    <div className={styles.preview}>
      <Control onClick={() => setDismissed(true)}>Show live input</Control>
      <Player key={scene.id + initial} scene={scene} initial={initial} />
    </div>
  );
}
