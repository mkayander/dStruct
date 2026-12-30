import styles from "./profile.module.css";

export function ProfilePageSkeleton() {
  return (
    <main
      aria-busy="true"
      className={styles.page}
      data-testid="profile-page-skeleton"
    >
      <div className={styles.skeleton} />
      <div className={styles.grid}>
        <div className={styles.skeleton} />
        <div className={styles.skeleton} />
      </div>
    </main>
  );
}
