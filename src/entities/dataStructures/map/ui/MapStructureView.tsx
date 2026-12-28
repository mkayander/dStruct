import { alpha, Box, useTheme } from "@mui/material";
import React, { useMemo } from "react";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { arrayDataItemSelectors } from "#/entities/dataStructures/array/model/arraySlice";
import { type ArrayStructureViewProps } from "#/entities/dataStructures/array/ui/ArrayStructureView";
import { StructureDisplayLabel } from "#/entities/dataStructures/array/ui/StructureDisplayLabel";
import { MapItem } from "#/entities/dataStructures/map/ui/MapItem";

type MapStructureViewProps = ArrayStructureViewProps;

export const MapStructureView: React.FC<MapStructureViewProps> = ({
  data,
  parentColorMap,
  sx,
}) => {
  const theme = useTheme();
  const items = useMemo(
    () => arrayDataItemSelectors.selectAll(data.nodes),
    [data.nodes],
  );

  const { displayLabel } = data;
  const isObject = data.argType === ArgumentType.OBJECT;

  return (
    <Box sx={{ width: "fit-content", ...sx }}>
      {displayLabel ? <StructureDisplayLabel label={displayLabel} /> : null}
      {isObject && (
        <Box component="code" sx={{ color: "primary.light" }}>
          {"{"}
        </Box>
      )}
      <Box
        component="table"
        sx={{
          width: "fit-content",
          borderCollapse: "separate",
          borderSpacing: 0,
          border: `1px solid ${alpha(theme.palette.primary.light, 0.3)}`,
          borderRadius: "4px",
          ...(isObject && {
            ml: 2,
            fontFamily: "monospace",
            border: "none",
            "& tr": { height: 30 },
          }),
          "&:hover": {
            border: `1px solid ${alpha(theme.palette.primary.light, 0.8)}`,
          },

          "& tr:first-of-type": {
            "& > td:first-of-type": {
              borderTopLeftRadius: "4px",
            },
            "& > td:last-child": {
              borderTopRightRadius: "4px",
            },
            "&::after": {
              borderRadius: "4px 4px 0 0",
            },
          },
          "& tr:last-child": {
            "& > td:first-of-type": {
              borderBottomLeftRadius: "4px",
            },
            "& > td:last-child": {
              borderBottomRightRadius: "4px",
            },
            "&::after": {
              borderRadius: "0 0 4px 4px",
            },
          },
        }}
      >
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
              <Box
                component="td"
                sx={{
                  width: 44,
                  height: 44,
                }}
              />
            </tr>
          )}
        </tbody>
      </Box>
      {isObject && (
        <Box component="code" sx={{ color: "primary.light" }}>
          {"}"}
        </Box>
      )}
    </Box>
  );
};
