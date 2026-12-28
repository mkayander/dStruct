"use client";
import { lazy, Suspense, useState } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import { useHomeStage } from "./HomeStage";
import { findRoute, type Search } from "./routes";
import styles from "./story.module.css";

const GraphPlayer = lazy(() => import("./GraphPlayer"));

const stations: Record<string, [number, number]> = {
  S: [36, 128],
  A: [158, 58],
  C: [315, 38],
  D: [472, 58],
  T: [594, 128],
  B: [315, 196],
};
const transit: typeof stations = {
  ...stations,
  A: [315, 42],
  B: [199, 202],
  C: [431, 202],
};

export function RouteStory() {
  const stage = useHomeStage();
  const { LL } = useI18nContext();
  const [method, setMethod] = useState<Search>("BFS");
  const [toll, setToll] = useState(9);
  const { roads, path, steps, cost } = findRoute(method, toll);
  const weighted = method === "Dijkstra";
  const points: typeof stations = weighted ? transit : stations;
  const result =
    path.join(" → ") + (weighted ? " · Cost " + cost : " · " + cost + " edges");
  return (
    <section className={styles.story}>
      <div>
        <span className={ui.label}>Graph lab</span>
        <h2>{LL.STUDIO_CHALLENGE()}</h2>
        <div className={styles.switches}>
          {(["BFS", "DFS", "Dijkstra"] as const).map((item) => (
            <Control
              key={item}
              aria-pressed={method === item}
              onClick={() => setMethod(item)}
            >
              {item}
            </Control>
          ))}
        </div>
        <p>
          {weighted
            ? "Compare total cost. The first route to reach T can still be beaten."
            : method === "BFS"
              ? "Visit one layer at a time. With equal edge costs, the first route to the goal is a shortest one."
              : "Follow the first branch as far as it goes. With alphabetical neighbors, A comes before B."}
        </p>
        {weighted && (
          <Control onClick={() => setToll(toll === 9 ? 3 : 9)}>
            Change A → T from {toll} to {toll === 9 ? 3 : 9}
          </Control>
        )}
        <details>
          <summary>{weighted ? "Distance updates" : "Visit order"}</summary>
          {steps.join(" · ")}
        </details>
      </div>
      <div className={styles.map}>
        <svg viewBox="0 0 630 250" aria-hidden="true">
          {roads.map(([from, to, weight]) => {
            const [startX, startY] = points[from]!,
              [endX, endY] = points[to]!;
            const index = path.indexOf(from);
            const active = index !== -1 && path[index + 1] === to;
            const midX = (startX + endX) / 2,
              midY = (startY + endY) / 2;
            return (
              <g key={from + to}>
                <line
                  x1={startX}
                  y1={startY}
                  x2={endX}
                  y2={endY}
                  stroke="#3c5071"
                  strokeWidth="4"
                />
                {active && (
                  <line
                    key={result}
                    className={styles.route}
                    x1={startX}
                    y1={startY}
                    x2={endX}
                    y2={endY}
                    pathLength="1"
                    stroke={weighted ? "var(--warm)" : "var(--active)"}
                    strokeWidth="5"
                    style={{ animationDelay: index * 190 + "ms" }}
                  />
                )}
                {weighted && (
                  <text
                    x={midX}
                    y={midY - 14}
                    textAnchor="middle"
                    fill="white"
                    fontSize="24"
                  >
                    {weight}
                  </text>
                )}
              </g>
            );
          })}
          {Object.entries(points).map(([name, [left, top]]) =>
            weighted && name === "D" ? null : (
              <g key={name}>
                <circle
                  cx={left}
                  cy={top}
                  r="23"
                  fill="#121e38"
                  stroke={path.includes(name) ? "var(--active)" : "#607fa7"}
                  strokeWidth="3"
                />
                <text
                  x={left}
                  y={top + 8}
                  fontSize="24"
                  textAnchor="middle"
                  fill="white"
                >
                  {name}
                </text>
              </g>
            ),
          )}
        </svg>
        <output>{result}</output>
        {stage && (
          <Control
            className={styles.explore}
            onClick={() => stage.setGraph(true)}
          >
            Explore graph in 3D
          </Control>
        )}
        {stage?.graph && (
          <Suspense
            fallback={
              <Control onClick={() => stage.setGraph(false)}>
                Cancel loading
              </Control>
            }
          >
            <GraphPlayer
              initial={method}
              toll={toll}
              close={() => stage.setGraph(false)}
            />
          </Suspense>
        )}
      </div>
    </section>
  );
}
