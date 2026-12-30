import styles from "./browser.module.css";

export function ProjectBrowserItemSkeleton() {
  return <div aria-hidden className={styles.skeleton} />;
}
