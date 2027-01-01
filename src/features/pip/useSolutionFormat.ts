import type { editor } from "monaco-editor";
import { useCallback, useEffect, useRef, useState } from "react";

import type { Language } from "../sandbox/drafts";

export function useSolutionFormat(language: Language, busy: boolean) {
  const [instance, setInstance] = useState<editor.IStandaloneCodeEditor | null>(
    null,
  );
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);
  const cancel = useCallback(() => {
    request.current?.abort();
    setPending(false);
    setMessage("");
  }, []);
  const clear = useCallback(() => {
    cancel();
    setInstance(null);
  }, [cancel]);
  // Do not keep a formatting worker alive after leaving the mission.
  useEffect(() => () => request.current?.abort(), []);
  // Clear transient feedback when editing resumes or the timeout expires.
  useEffect(() => {
    if (!message || pending) return;
    const timer = setTimeout(() => setMessage(""), 3600);
    const subscription = instance?.onDidChangeModelContent(() =>
      setMessage(""),
    );
    return () => {
      clearTimeout(timer);
      subscription?.dispose();
    };
  }, [instance, message, pending]);

  function format() {
    const model = instance?.getModel();
    if (!instance || !model || busy || request.current) return;
    const code = model.getValue();
    if (!code.trim()) return;
    if (code.length > 32768) {
      setMessage("Shorten the solution to 32,768 characters first.");
      return;
    }
    const version = model.getVersionId();
    const controller = new AbortController();
    request.current = controller;
    const unavailable = "Formatter unavailable. Try again.";
    let worker: Worker;
    try {
      worker =
        language === "python"
          ? new Worker(new URL("./pythonFormat.worker.ts", import.meta.url))
          : new Worker(
              new URL(
                "../codeRunner/lib/workers/prettierFormat.worker.ts",
                import.meta.url,
              ),
            );
    } catch {
      request.current = null;
      setMessage(unavailable);
      return;
    }
    setPending(true);
    setMessage("Formatting…");
    const timer = setTimeout(() => finish(unavailable), 30000);
    const changed = model.onDidChangeContent(() => finish(""));
    controller.signal.addEventListener("abort", () => {
      changed.dispose();
      clearTimeout(timer);
      worker.terminate();
      request.current = null;
    });
    function finish(text: string) {
      if (controller.signal.aborted) return;
      controller.abort();
      setPending(false);
      setMessage(text);
    }
    worker.onerror = () => finish(unavailable);
    worker.onmessageerror = () => finish(unavailable);
    worker.onmessage = ({ data }) => {
      if (controller.signal.aborted) return;
      if (
        model.isDisposed() ||
        model !== instance.getModel() ||
        version !== model.getVersionId()
      )
        return finish("");
      if (data.type === "ERROR")
        return finish("Check the syntax before formatting.");
      if (typeof data.formatted !== "string" || !data.formatted.trim())
        return finish(unavailable);
      const formatted = data.formatted.replace(/\r?\n/g, model.getEOL());
      if (formatted === code) return finish("Already formatted");
      if (formatted.length > 32768)
        return finish("Formatted code would exceed 32,768 characters.");
      finish("Formatted");
      const selection = instance.getSelection();
      const scroll = instance.getScrollTop();
      instance.pushUndoStop();
      instance.executeEdits("pip.format", [
        { range: model.getFullModelRange(), text: formatted },
      ]);
      instance.pushUndoStop();
      if (selection) instance.setSelection(selection);
      instance.setScrollTop(scroll);
    };
    worker.postMessage({ type: "FORMAT", requestId: "pip", code });
  }
  const success = message === "Formatted" || message === "Already formatted";
  return {
    instance,
    setInstance,
    clear,
    cancel,
    format,
    pending,
    message,
    success,
  };
}
