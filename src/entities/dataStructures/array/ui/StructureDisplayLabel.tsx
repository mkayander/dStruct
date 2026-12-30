import React from "react";

import styles from "../../structures.module.css";

type StructureDisplayLabelProps = {
  label: string;
};

/** Small caption above a runtime structure when we inferred a variable name from user code. */
export const StructureDisplayLabel: React.FC<StructureDisplayLabelProps> = ({
  label,
}) => <div className={styles.caption}>{label}</div>;
