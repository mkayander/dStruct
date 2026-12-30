import type { ComponentProps } from "react";

import styles from "./panels.module.css";

export function PanelWrapper({
  className = "",
  ...props
}: ComponentProps<"div">) {
  return <div className={styles.panel + " " + className} {...props} />;
}
