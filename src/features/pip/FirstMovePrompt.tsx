import type { editor } from "monaco-editor";
import { useId } from "react";
import type { FC } from "react";

import type { Move } from "./firstMove";
import { firstMoveEdit } from "./firstMove";
import styles from "./firstMove.module.css";
import type { useSolutionFormat } from "./useSolutionFormat";

function applyMove(instance: editor.IStandaloneCodeEditor | null, move: Move) {
  const model = instance?.getModel();
  if (!instance || !model || model.isDisposed()) return;
  const edit = firstMoveEdit(move, model.getLanguageId(), model.getValue());
  if (!edit) return;
  const { lineNumber, column } = model.getPositionAt(edit.offset);
  instance.pushUndoStop();
  const applied = instance.executeEdits("pip.firstMove", [
    {
      range: {
        startLineNumber: lineNumber,
        endLineNumber: lineNumber,
        startColumn: column,
        endColumn: column,
      },
      text: edit.text,
    },
  ]);
  instance.pushUndoStop();
  if (!applied) return;
  instance.setPosition({ lineNumber, column: column + edit.text.length });
  instance.revealLineInCenterIfOutsideViewport(lineNumber);
  instance.focus();
}

type Props = {
  move: Move;
  formatter: ReturnType<typeof useSolutionFormat>;
  preview: boolean;
  toggle: () => void;
};

export const FirstMove: FC<Props> = ({ move, formatter, preview, toggle }) => {
  const example = useId();
  return (
    <div className={styles.guide} data-testid="pip-first-move">
      <div className={styles.row}>
        <span aria-live="polite">
          {preview
            ? "Move from 0 to " + move.next + "."
            : "Return one ID per step."}
        </span>
        <button
          type="button"
          aria-expanded={preview}
          aria-controls={example}
          onClick={toggle}
        >
          {preview ? "Hide first move" : "Show first move"}
        </button>
      </div>
      <div id={example} hidden={!preview} className={styles.row}>
        <code id={example + "-code"} dir="ltr">
          {move.line}
        </code>
        <button
          type="button"
          aria-describedby={example + "-code"}
          disabled={!formatter.instance || formatter.pending}
          onClick={() => applyMove(formatter.instance, move)}
        >
          Apply edit
        </button>
      </div>
    </div>
  );
};
