import DeleteOutline from "@mui/icons-material/DeleteOutlined";
import Timeline from "@mui/icons-material/Timeline";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import React, { useId, useState } from "react";

import {
  type GraphInput,
  parseEdges,
} from "#/entities/dataStructures/graph/lib/graphInput";
import { useI18nContext } from "#/shared/hooks";

type Row = { from: string; to: string; weight: string };
const emptyRow: Row = { from: "", to: "", weight: "" };

const serializeRows = (rows: Row[]): string | undefined => {
  const edges: GraphInput = [];
  for (const { from, to, weight } of rows) {
    if (!from.trim() || !to.trim()) return;
    const edge: GraphInput[number] = [Number(from), Number(to)];
    if (weight.trim()) edge.push(Number(weight));
    if (!edge.every(Number.isFinite)) return;
    edges.push(edge);
  }
  return JSON.stringify(edges);
};

export const GraphEdgeEditor: React.FC<{
  input: string;
  onApply: (value: string) => void;
}> = ({ input, onApply }) => {
  const { LL } = useI18nContext();
  const heading = useId();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [invalid, setInvalid] = useState(false);
  const open = () => {
    const edges = parseEdges(input);
    setInvalid(!edges);
    setRows(
      edges?.map(([from, to, weight]) => ({
        from: String(from),
        to: String(to),
        weight: weight === undefined ? "" : String(weight),
      })) ?? [],
    );
  };
  const close = () => setRows(null);
  const serialized = rows ? serializeRows(rows) : undefined;
  const labels = {
    from: LL.GRAPH_FROM(),
    to: LL.GRAPH_TO(),
    weight: LL.GRAPH_WEIGHT(),
  };
  return (
    <>
      <IconButton
        title={LL.GRAPH_EDIT()}
        aria-label={LL.GRAPH_EDIT()}
        size="small"
        onClick={open}
      >
        <Timeline fontSize="small" />
      </IconButton>
      <Dialog
        open={rows !== null}
        onClose={close}
        aria-labelledby={heading}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle id={heading}>{LL.GRAPH_EDIT()}</DialogTitle>
        <DialogContent>
          {invalid ? (
            <Typography color="error">{LL.GRAPH_INVALID()}</Typography>
          ) : (
            <Stack spacing={2} sx={{ pt: 1 }}>
              {rows?.map((row, index) => (
                <Stack key={index} direction="row" spacing={1}>
                  {(["from", "to", "weight"] as const).map((field) => (
                    <TextField
                      key={field}
                      size="small"
                      type="number"
                      label={labels[field]}
                      slotProps={{ htmlInput: { step: "any" } }}
                      required={field !== "weight"}
                      value={row[field]}
                      onChange={(event) => {
                        const value = event.target.value;
                        setRows(
                          rows.map((item, position) =>
                            position === index
                              ? { ...item, [field]: value }
                              : item,
                          ),
                        );
                      }}
                    />
                  ))}
                  <IconButton
                    aria-label={LL.DELETE()}
                    onClick={() =>
                      setRows(rows.filter((_, position) => position !== index))
                    }
                  >
                    <DeleteOutline />
                  </IconButton>
                </Stack>
              ))}
              <Button onClick={() => setRows([...(rows ?? []), emptyRow])}>
                {LL.GRAPH_ADD()}
              </Button>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>{LL.CANCEL()}</Button>
          <Button
            variant="contained"
            disabled={invalid || !serialized}
            onClick={() => {
              if (serialized && !invalid) onApply(serialized);
              close();
            }}
          >
            {LL.GRAPH_APPLY()}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
