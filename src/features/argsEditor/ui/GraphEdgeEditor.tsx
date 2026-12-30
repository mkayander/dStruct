import React, { useState } from "react";

import {
  type GraphInput,
  parseEdges,
} from "#/entities/dataStructures/graph/lib/graphInput";
import { useI18nContext } from "#/shared/hooks";
import { Field } from "#/shared/ui/molecules/Field";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import { Modal } from "#/shared/ui/studio/Modal";
import dialog from "#/shared/ui/studio/modal.module.css";

import styles from "./arguments.module.css";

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
      <Control
        className={styles.tool}
        title={LL.GRAPH_EDIT()}
        aria-label={LL.GRAPH_EDIT()}
        onClick={open}
      >
        <Glyph name="edges" />
      </Control>
      <Modal open={rows !== null} onClose={close} title={LL.GRAPH_EDIT()}>
        {invalid ? (
          <p role="alert">{LL.GRAPH_INVALID()}</p>
        ) : (
          <div className={dialog.form}>
            {rows?.map((row, index) => (
              <div key={index} className={styles.edge}>
                {(["from", "to", "weight"] as const).map((field) => (
                  <Field
                    key={field}

                    type="number"
                    label={labels[field]}
                    step="any"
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
                <Control
                  className={styles.tool}
                  aria-label={LL.DELETE()}
                  onClick={() =>
                    setRows(rows.filter((_, position) => position !== index))
                  }
                >
                  <Glyph name="trash" />
                </Control>
              </div>
            ))}
            <Control onClick={() => setRows([...(rows ?? []), emptyRow])}>
              {LL.GRAPH_ADD()}
            </Control>
          </div>
        )}

        <div className={dialog.actions}>
          <Control onClick={close}>{LL.CANCEL()}</Control>
          <Control
            data-primary="true"
            disabled={invalid || !serialized}
            onClick={() => {
              if (serialized && !invalid) onApply(serialized);
              close();
            }}
          >
            {LL.GRAPH_APPLY()}
          </Control>
        </div>
      </Modal>
    </>
  );
};
