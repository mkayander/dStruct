import React, { useMemo } from "react";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import {
  type ArrayData,
  arrayDataItemSelectors,
} from "#/entities/dataStructures/array/model/arraySlice";

import styles from "../../structures.module.css";
import { ArrayItem } from "./ArrayItem";
import { StructureDisplayLabel } from "./StructureDisplayLabel";

type ArrayBracketProps = {
  argType: ArgumentType;
  side?: "left" | "right";
};

const ArrayBracket: React.FC<ArrayBracketProps> = ({
  argType,
  side = "left",
}) => {
  if (argType === ArgumentType.SET) {
    const char = side === "left" ? "<" : ">";
    return <span className={styles.set}>{char}</span>;
  }
  if (argType === ArgumentType.STRING) {
    return <span>&quot;</span>;
  }

  return <span className={styles.bracket} data-side={side} />;
};

export type ArrayStructureViewProps = {
  data: ArrayData;
  parentColorMap?: ArrayData["colorMap"];
};

export const ArrayStructureView: React.FC<ArrayStructureViewProps> = ({
  data,
  parentColorMap,
}) => {
  const items = useMemo(() => {
    return arrayDataItemSelectors.selectAll(data.nodes);
  }, [data.nodes]);

  const { argType, displayLabel } = data;

  return (
    <div className={styles.structure}>
      {displayLabel ? <StructureDisplayLabel label={displayLabel} /> : null}
      <div className={styles.array}>
        <ArrayBracket argType={argType} />
        <div className={styles.array}>
          {items.length > 0 ? (
            items.map((item) => (
              <ArrayItem
                key={item.id}
                colorMap={data.colorMap ?? parentColorMap}
                item={item}
              />
            ))
          ) : (
            <div style={{ width: 32 }} />
          )}
        </div>
        <ArrayBracket argType={argType} side="right" />
      </div>
    </div>
  );
};
