import React, { useMemo } from "react";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { arrayDataItemSelectors } from "#/entities/dataStructures/array/model/arraySlice";
import { type ArrayStructureViewProps } from "#/entities/dataStructures/array/ui/ArrayStructureView";
import { StructureDisplayLabel } from "#/entities/dataStructures/array/ui/StructureDisplayLabel";
import { MapItem } from "#/entities/dataStructures/map/ui/MapItem";

import styles from "../../structures.module.css";

type MapStructureViewProps = ArrayStructureViewProps;

export const MapStructureView: React.FC<MapStructureViewProps> = ({
  data,
  parentColorMap,
}) => {
  const items = useMemo(
    () => arrayDataItemSelectors.selectAll(data.nodes),
    [data.nodes],
  );

  const { displayLabel } = data;
  const isObject = data.argType === ArgumentType.OBJECT;

  return (
    <div className={styles.structure}>
      {displayLabel ? <StructureDisplayLabel label={displayLabel} /> : null}
      {isObject && <code>{"{"}</code>}
      <table className={styles.map} data-object={isObject}>
        <tbody>
          {items.map((item) => (
            <MapItem
              key={item.id}
              item={item}
              isObject={isObject}
              colorMap={data.colorMap ?? parentColorMap}
            />
          ))}
          {!isObject && items.length === 0 && (
            <tr>
              <td className={styles.empty} />
            </tr>
          )}
        </tbody>
      </table>
      {isObject && <code>{"}"}</code>}
    </div>
  );
};
