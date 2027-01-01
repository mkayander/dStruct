import { names } from "./levels";
import styles from "./mission.module.css";

const goals = [
  "Reach the gold beacon at 24. Any safe route wins.",
  "Reach 24 in eight moves. One charge per move.",
  "Find the shortest route through a different maze.",
  "Is the beacon reachable? Detect when a route is impossible.",
  "Cut diagonally. Use the fewest cells from 0 to 24.",
  "One charge breaks one raised wall. Minimize moves from 0 to 24.",
  "Find the earliest time Pip can swim from the top left to the bottom right.",
  "Cross from any top tile to any bottom tile. Find the last day a dry path remains.",
];

export function TaskHeading({
  level,
  expanded = true,
  toggle,
}: {
  level: number;
  expanded?: boolean;
  toggle?: () => void;
}) {
  return (
    <>
      <div className={styles.heading}>
        <h1>{names[level]}</h1>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={toggle ? "pip-task" : undefined}
          disabled={!toggle}
          onClick={toggle}
        >
          Task details <span aria-hidden="true">{expanded ? "⌃" : "⌄"}</span>
        </button>
      </div>
      <p>{goals[level]}</p>
    </>
  );
}

export function TaskDetails({
  level,
  close,
}: {
  level: number;
  close?: () => void;
}) {
  const advanced = level >= 4;
  return (
    <>
      <button
        type="button"
        aria-label="Close task details"
        disabled={!close}
        onClick={close}
      >
        ×
      </button>
      <strong>Task details</strong>
      <p>
        {advanced
          ? [
              "Return the fewest cells including both ends. Use eight directions.",
              "Return the fewest moves with k wall breaks. Use four directions.",
              "Return the minimum water height. Use four directions.",
              "Return the last safe day. Use four directions.",
            ][level - 4]
          : "Return cell IDs from 0 to 24, including both ends. Move up, down, left or right. Return [] if blocked."}
      </p>
      <p>
        {level === 7
          ? "Each day floods the next [row, column], counting from 1. Day 0 is dry. "
          : level === 6
            ? "Each cell gives the height at which it becomes swimmable. "
            : "0 = open · 1 = wall. "}
        {!advanced ? "ID = row × 5 + column. " : ""}Your function must solve two
        inputs{advanced ? " of different sizes" : ""}.
      </p>
    </>
  );
}

export function WaterTimeline({
  level,
  time,
  change,
}: {
  level: number;
  time: number;
  change?: (value: number) => void;
}) {
  return (
    <label className={styles.row}>
      {level === 6 ? "Time" : "Day"} · {time}
      <input
        aria-label="Water timeline"
        type="range"
        min={0}
        max={level === 6 ? 24 : 25}
        value={time}
        disabled={!change}
        onChange={(event) => change?.(+event.target.value)}
      />
    </label>
  );
}
