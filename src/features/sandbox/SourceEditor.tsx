import type { editor } from "monaco-editor";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control } from "#/shared/ui/studio/Controls";

import type { Language } from "./drafts";
import type { Observation } from "./protocol";
import styles from "./sandbox.module.css";
import type { inspected, Pin } from "./timeline";

const CodeRunner = dynamic(
  () =>
    import("#/features/codeRunner/ui/CodeRunner").then(
      (module) => module.CodeRunner,
    ),
  { ssr: false },
);

type Props = {
  code: string;
  language: Language;
  change: (value: string) => void;
  view: ReturnType<typeof inspected>;
  select: (pin: Pin) => void;
};

function decorations(step: Observation | undefined, waiting?: number) {
  const marks: editor.IModelDeltaDecoration[] = [];
  function line(number: number, marker: string, background: string) {
    marks.push({
      range: {
        startLineNumber: number,
        startColumn: 1,
        endLineNumber: number,
        endColumn: 1,
      },
      options: {
        isWholeLine: true,
        className: background,
        linesDecorationsClassName: marker,
      },
    });
  }
  if (step?.line) {
    line(step.line, styles.marker!, styles.active!);
    if (step.column && step.endColumn)
      marks.push({
        range: {
          startLineNumber: step.line,
          startColumn: step.column,
          endLineNumber: step.endLine ?? step.line,
          endColumn: step.endColumn,
        },
        options: { className: styles.span },
      });
  }
  if (waiting) line(waiting, styles.waitingMarker!, styles.waiting!);
  return marks;
}

export const SourceEditor: React.FC<Props> = ({
  code,
  language,
  change,
  view,
  select,
}) => {
  const { LL } = useI18nContext();
  const [plain, setPlain] = useState(false);
  const [editor, setEditor] = useState<editor.IStandaloneCodeEditor | null>(
    null,
  );
  const [paste, setPaste] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const clear = useCallback(() => setEditor(null), []);
  const waiting = view.viewed !== view.active ? view.viewed?.line : undefined;
  const event = view.step?.event;
  // Decorations refer only to this revision. Do not write to the model, undo stack or selection.
  useEffect(() => {
    if (!editor || editor.getModel()?.getValue() !== code) return;
    const collection = editor.createDecorationsCollection(
      decorations(event, waiting),
    );
    const reveal = waiting ?? event?.line;
    if (reveal) editor.revealLineInCenterIfOutsideViewport(reveal);
    return () => collection.clear();
  }, [code, editor, event, waiting]);
  // Pin only an unambiguous recorded identifier on the current instruction.
  useEffect(() => {
    if (!editor || !view.viewed || !view.lines) return;
    const action = editor.addAction({
      id: "dstruct.pin",
      label: LL.SANDBOX_EDITOR_PIN(),
      contextMenuGroupId: "navigation",
      run(instance) {
        const position = instance.getPosition();
        if (!position || position.lineNumber !== view.lines) return;
        const name = instance.getModel()?.getWordAtPosition(position)?.word;
        const found = view.locals.filter((local) => local.name === name);
        if (found.length === 1 && view.viewed)
          select({
            id: found[0]!.id,
            name: found[0]!.name,
            frame: view.viewed.id,
          });
      },
    });
    return () => action.dispose();
  }, [editor, LL, view, select]);
  function replace() {
    if (editor?.getModel() && !plain) {
      editor.focus();
      editor.setSelection(editor.getModel()!.getFullModelRange());
    } else textarea.current?.select();
    setPaste(true);
  }
  return (
    <>
      <div className={styles.row}>
        <Control disabled={!plain && !editor} onClick={replace}>
          {LL.SANDBOX_PASTE()}
        </Control>
        <Control aria-pressed={plain} onClick={() => setPlain(!plain)}>
          {LL.SANDBOX_PLAIN()}
        </Control>
      </div>
      {paste && <small>{LL.SANDBOX_PASTE_HINT()}</small>}
      <div className={styles.editor} dir="ltr">
        {plain ? (
          <textarea
            ref={textarea}
            aria-label={LL.SANDBOX_SOURCE()}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            value={code}
            onChange={(event) => {
              setPaste(false);
              change(event.target.value);
            }}
          />
        ) : (
          <CodeRunner
            key={language}
            height="100%"
            value={code}
            language={language}
            onEditorUnmount={clear}
            setTextModel={() => {}}
            setEditorInstance={setEditor}
            options={{
              ariaLabel: LL.SANDBOX_SOURCE(),
              fontSize: 14,
              minimap: { enabled: false },
              wordWrap: "on",
              tabSize: language === "python" ? 4 : 2,
              lineNumbersMinChars: 2,
              lineDecorationsWidth: 12,
              folding: false,
              stickyScroll: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              links: false,
            }}
            onChange={(value) => {
              if (value !== undefined && value !== code) {
                setPaste(false);
                change(value);
              }
            }}
          />
        )}
      </div>
    </>
  );
};
