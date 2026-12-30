import React from "react";

import type {
  ArrayData,
  ArrayDataState,
  ArrayItemData,
} from "#/entities/dataStructures/array/model/arraySlice";
import { StructureDisplayLabel } from "#/entities/dataStructures/array/ui/StructureDisplayLabel";
import { MatrixRow } from "#/entities/dataStructures/matrix/ui/MatrixRow";

import styles from "../../structures.module.css";

type MatrixStructureViewProps = {
  data: ArrayData;
  arrayState: ArrayDataState;
};

export const MatrixStructureView: React.FC<MatrixStructureViewProps> = ({
  data,
  arrayState,
}) => {
  const lastNode = data.nodes.entities[String(data.nodes.ids.at(-1))];
  const lastIndex = lastNode?.index ?? 0;

  const dataArray = data.nodes.ids.map((id) => data.nodes.entities[id]);
  const items = new Array<ArrayItemData | undefined>(lastIndex + 1);
  dataArray.forEach((node) => {
    if (node) {
      items[node.index] = node;
    }
  });

  return (
    <div className={styles.matrix}>
      {data.displayLabel ? (
        <StructureDisplayLabel label={data.displayLabel} />
      ) : null}
      <table>
        <thead>
          <tr>
            {data.colHeaders ? (
              <>
                <th scope="col" />
                {data.colHeaders.map((value, index) => (
                  <th key={index} scope="col">
                    {value}
                  </th>
                ))}
              </>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {items.map((node, index) => {
            if (!node) return null;

            const name = node.childName ?? "";
            const nodeData = arrayState[name];
            const header = data.rowHeaders?.[node.index];
            if (nodeData) {
              return (
                <MatrixRow
                  key={name}
                  header={header}
                  data={nodeData}
                  parentColorMap={data.colorMap}
                />
              );
            }

            return (
              <tr key={index} style={{ height: 43 }}>
                {header ? <th scope="row">{header}</th> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
