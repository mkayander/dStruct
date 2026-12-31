import type { EditorProps, Monaco } from "@monaco-editor/react";
import type { editor } from "monaco-editor";
import dynamic from "next/dynamic";
import React, { useCallback, useRef, useState } from "react";

import "#/features/codeRunner/lib/configureMonacoLoader";
import { tokens } from "#/shared/design-system/tokens/tokens";
import { useDeferredClientMount } from "#/shared/hooks/useDeferredClientMount";
import { useMobileLayout } from "#/shared/hooks/useMobileLayout";

import styles from "./editor.module.css";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => <div className={styles.loading} />,
});

type CodeRunnerProps = EditorProps & {
  isUpdating?: boolean;
  setMonacoInstance?: React.Dispatch<React.SetStateAction<Monaco | null>>;
  setEditorInstance?: React.Dispatch<
    React.SetStateAction<editor.IStandaloneCodeEditor | null>
  >;
  setTextModel: React.Dispatch<React.SetStateAction<editor.ITextModel | null>>;
  /** Clears parent-held Monaco refs when the shell unmounts or Activity hides the route. */
  onEditorUnmount?: () => void;
};

type MonacoEditorShellInnerProps = CodeRunnerProps;

const MonacoEditorShellInner: React.FC<MonacoEditorShellInnerProps> = ({
  onEditorUnmount,
  setMonacoInstance,
  setEditorInstance,
  setTextModel,
  height,
  ...restProps
}) => {
  const isMobile = useMobileLayout();
  const [hasErrors, setHasErrors] = useState(false);
  const errorSeverity = useRef<number | null>(null);
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);

  const disposeEditor = useCallback(() => {
    editorRef.current?.dispose();
    editorRef.current = null;
  }, []);

  const onShellCleanup = useCallback(() => {
    disposeEditor();
    setHasErrors(false);
    onEditorUnmount?.();
  }, [disposeEditor, onEditorUnmount]);

  const { isReady, mountKey } = useDeferredClientMount(onShellCleanup);

  const resolvedHeight =
    typeof height === "number" ? `calc(${height}px - 6vh)` : height;

  return (
    <div
      className={styles.shell}
      style={{ height: height === "100%" ? "100%" : undefined }}
    >
      {!isReady ? (
        <div
          className={styles.loading}
          data-testid="playground-monaco-editor-loading"
          style={{ height: resolvedHeight ?? "400px" }}
        />
      ) : (
        <div
          className={styles.model}
          data-testid="playground-monaco-editor"
          aria-invalid={hasErrors}
        >
          <MonacoEditor
            key={mountKey}
            theme="app-dark"
            options={{
              fontSize: 13,
              lineHeight: 19,
              padding: { top: 8, bottom: 8 },
              scrollbar: {
                verticalScrollbarSize: 10,
                horizontalScrollbarSize: 10,
              },
              renderLineHighlightOnlyWhenFocus: true,
              minimap: { enabled: false },
              tabSize: 2,
              fixedOverflowWidgets: true,
              lineNumbersMinChars: 3,
              lineDecorationsWidth: 6,
              folding: !isMobile,
              stickyScroll: { enabled: false },
              wordWrap: "on",
            }}
            {...restProps}
            beforeMount={(monaco) => {
              monaco.editor.defineTheme("app-dark", {
                base: "vs-dark",
                inherit: true,
                rules: [
                  {
                    token: "keyword",
                    foreground: tokens["depth-far"].slice(1),
                  },
                  { token: "string", foreground: tokens.action.slice(1) },
                  { token: "number", foreground: tokens.focus.slice(1) },
                  {
                    token: "comment",
                    foreground: "92A9C6",
                    fontStyle: "italic",
                  },
                  {
                    token: "type.identifier",
                    foreground: tokens["depth-near"].slice(1),
                  },
                  { token: "delimiter", foreground: "B8CDE9" },
                ],
                colors: {
                  "editor.background": "#00000000",
                  "editorGutter.background": "#00000000",
                  "editor.foreground": tokens.text,
                  "editor.lineHighlightBorder": "#00000000",
                  "editor.lineHighlightBackground": tokens.panel,
                  "editorLineNumber.foreground": tokens.secondary + "bf",
                  "editorLineNumber.activeForeground": tokens.action,
                  "editorCursor.foreground": tokens.action,
                  "editor.selectionBackground": tokens.action + "40",
                  "editor.inactiveSelectionBackground": tokens.secondary + "30",
                  "editorIndentGuide.background1": tokens.outline,
                  "editorIndentGuide.activeBackground1":
                    tokens.secondary + "88",
                  "scrollbarSlider.background": tokens.secondary + "30",
                  "scrollbarSlider.hoverBackground": tokens.secondary + "55",
                  "scrollbarSlider.activeBackground": tokens.secondary + "80",
                  "editorWidget.background": tokens.panel,
                  "editorWidget.border": tokens.outline,
                  focusBorder: tokens.action,
                },
              });
              restProps.beforeMount?.(monaco);
            }}
            height={resolvedHeight}
            onValidate={(markers) => {
              setHasErrors(
                markers.some(
                  (marker) => marker.severity === errorSeverity.current,
                ),
              );
              restProps.onValidate?.(markers);
            }}
            onMount={(mountedEditor, monaco) => {
              errorSeverity.current = monaco.MarkerSeverity.Error;
              const model = mountedEditor.getModel();

              if (!model) {
                console.error("No model found");
                return;
              }

              editorRef.current = mountedEditor;
              setEditorInstance?.(mountedEditor);
              setMonacoInstance?.(monaco);
              setTextModel(model);
            }}
          />
        </div>
      )}
    </div>
  );
};

/**
 * Monaco wrapper for the playground code panel.
 * Defers mount one frame, disposes on Activity hide/unmount, and clears parent refs.
 */
export const CodeRunner: React.FC<CodeRunnerProps> = (props) => {
  return <MonacoEditorShellInner {...props} />;
};
