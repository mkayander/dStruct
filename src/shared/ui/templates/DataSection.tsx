import type { ReactNode } from "react";

import styles from "./panels.module.css";

export function DataSection({
  title,
  children,
  isLoading,
}: {
  title: string;
  children: ReactNode;
  isLoading?: boolean;
}) {
  return (
    <section className={styles.section} aria-busy={isLoading}>
      <h2>{title}</h2>
      {isLoading ? <progress /> : children}
    </section>
  );
}
