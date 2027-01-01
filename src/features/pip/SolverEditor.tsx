import dynamic from "next/dynamic";
import { useEffect } from "react";

import type { Language } from "../sandbox/drafts";
import styles from "./mission.module.css";
import type { useSolutionFormat } from "./useSolutionFormat";

const CodeRunner = dynamic(
  () =>
    import("#/features/codeRunner/ui/CodeRunner").then(
      (module) => module.CodeRunner,
    ),
  { ssr: false },
);

export function SolverEditor({
  formatter,
  code,
  language,
  line,
  focus,
  change,
}: {
  formatter: ReturnType<typeof useSolutionFormat>;
  code: string;
  language: Language;
  line: number;
  focus: () => void;
  change: (value: string) => void;
}) {
  const { instance, setInstance, clear } = formatter;
  // Follow the recorded statement without moving the caret or overwriting undo history.
  useEffect(() => {
    if (!instance || !line || instance.getModel()?.getValue() !== code) return;
    const marks = instance.createDecorationsCollection([
      {
        range: {
          startLineNumber: line,
          endLineNumber: line,
          startColumn: 1,
          endColumn: 1,
        },
        options: {
          isWholeLine: true,
          className: styles.activeLine,
          linesDecorationsClassName: styles.activeMarker,
        },
      },
    ]);
    instance.revealLineInCenterIfOutsideViewport(line);
    return () => marks.clear();
  }, [code, instance, line]);
  return (
    <div
      className={styles.solver}
      data-testid="pip-editor"
      onFocusCapture={focus}
      onKeyDownCapture={(event) => {
        if (
          event.shiftKey &&
          event.altKey &&
          event.code === "KeyF" &&
          !event.metaKey &&
          !event.ctrlKey
        ) {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) formatter.format();
        }
      }}
      data-line={line || undefined}
    >
      <CodeRunner
        height="100%"
        value={code}
        language={language}
        setTextModel={() => {}}
        setEditorInstance={setInstance}
        onEditorUnmount={clear}
        options={{
          ariaLabel: "Solution",
          fontSize: 14,
          lineHeight: 22,
          padding: { top: 12, bottom: 12 },
          minimap: { enabled: false },
          overviewRulerBorder: false,
          hideCursorInOverviewRuler: true,
          wordWrap: "on",
          wrappingIndent: "same",
          tabSize: language === "python" ? 4 : 2,
          lineNumbersMinChars: 3,
          lineDecorationsWidth: 9,
          folding: false,
          stickyScroll: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          links: false,
          renderLineHighlightOnlyWhenFocus: true,
          scrollbar: {
            useShadows: false,
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8,
            alwaysConsumeMouseWheel: false,
          },
          fixedOverflowWidgets: true,
        }}
        onChange={(value) => {
          if (value !== undefined && value !== code) change(value);
        }}
      />
    </div>
  );
}
