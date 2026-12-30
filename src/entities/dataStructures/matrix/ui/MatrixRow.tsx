import React, { useMemo } from "react";

import { arrayDataItemSelectors } from "#/entities/dataStructures/array/model/arraySlice";
import { ArrayItem } from "#/entities/dataStructures/array/ui/ArrayItem";
import { type ArrayStructureViewProps } from "#/entities/dataStructures/array/ui/ArrayStructureView";

import styles from "../../structures.module.css";

type MatrixRowProps = ArrayStructureViewProps & {
  header?: string;
};

export const MatrixRow: React.FC<MatrixRowProps> = ({
  data,
  header,
  parentColorMap,
}) => {
  const items = useMemo(
    () => arrayDataItemSelectors.selectAll(data.nodes),
    [data.nodes],
  );

  return (
    <tr>
      {header ? <th scope="row">{header}</th> : null}
      {items.length > 0 ? (
        items.map((item) => (
          <td key={item.id}>
            <ArrayItem
              colorMap={data.colorMap ?? parentColorMap}
              isGrid={true}
              item={item}
            />
          </td>
        ))
      ) : (
        <td className={styles.empty} />
      )}
    </tr>
  );
};
