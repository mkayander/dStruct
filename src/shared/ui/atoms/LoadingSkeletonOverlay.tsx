import { selectIsInitialized } from "#/features/project/model/projectSlice";
import { useAppSelector } from "#/store/hooks";

import styles from "../templates/panels.module.css";

export function LoadingSkeletonOverlay() {
  const isInitialized = useAppSelector(selectIsInitialized);
  return isInitialized ? null : (
    <div aria-hidden="true" className={styles.overlay} />
  );
}
