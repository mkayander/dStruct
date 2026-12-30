import type { ComponentProps } from "react";

import styles from "./controls.module.css";

export function Control({
  className = "",
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={styles.control + " " + className}
      {...props}
    />
  );
}

export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return (
    <span className={styles.select}>
      <select className={styles.control + " " + className} {...props} />
      <Glyph name="chevron" />
    </span>
  );
}

const paths = {
  search: "M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
  adjust: "M3 7h3m4 0h11M3 17h11m4 0h3M6 4h4v6H6zM14 14h4v6h-4z",
  minus: "M5 12h14",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  edges: "M3 16l6-8 6 6 6-10",
  grip: "M9 6h.5M9 12h.5M9 18h.5M15 6h.5M15 12h.5M15 18h.5",
  folder: "M3 5h7l2 3h9v12H3z",
  edit: "M4 16 16 4l4 4L8 20H4z M13 7l4 4",
  plus: "M12 5v14 M5 12h14",
  tree: "M9 3h6v5H9z M12 8v4 M5 16v-4h14v4 M2 16h6v5H2z M16 16h6v5h-6z",
  chart: "M4 20V10m8 10V4m8 16v-7",
  copy: "M9 9h12v12H9z M15 5V3H3v12h2",
  format: "M4 5h16M8 10h10M8 15h7M4 20h16",
  chevron: "M6 9L12 15L18 9",
  menu: "M3 6H21M3 12H21M3 18H21",
  play: "M7 4 20 12 7 20Z",
  pause: "M8 5V19M16 5V19",
  back: "M5 5V19M19 5 8 12 19 19Z",
  next: "M19 5V19M5 5 16 12 5 19Z",
  muted: "M11 4 5 9H2V15H5L11 20ZM16 9 22 15M16 15 22 9",
  sound: "M11 4 5 9H2V15H5L11 20ZM15 8Q19 12 15 16M18 5Q25 12 18 19",
  reset: "M3 11a9 9 0 1 1 2.64 7.36M3 4v7h7",
  expand: "M4 10V4H10 M14 4H20V10 M20 14V20H14 M10 20H4V14",
  close: "M5 5 19 19M5 19 19 5",
  arrow: "M3 12H21M14 5 21 12 14 19",
  code: "M7 7 2 12 7 17M17 7 22 12 17 17M14 4 10 20",
};
export function Glyph({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill={name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
