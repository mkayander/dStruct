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
