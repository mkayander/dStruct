import type { EditorProps, Monaco } from "@monaco-editor/react";
import type { editor } from "monaco-editor";
import dynamic from "next/dynamic";
import React, { useCallback, useRef, useState } from "react";

import "#/features/codeRunner/lib/configureMonacoLoader";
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

              monaco.editor.defineTheme("app-dark", {
                base: "vs-dark",
                inherit: true,
                rules: [],
                colors: {
                  "editor.background": "#00000000",
                  focusBorder: "#00000000",
                },
              });

              monaco.editor.setTheme("app-dark");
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
