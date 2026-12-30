"use client";

import { loader } from "@monaco-editor/react";

import { monacoAssetPath } from "#/shared/lib/monacoAssets";

// Stage the installed editor during setup. Never load a third-party script
// into the page containing source, inputs, locally saved drafts or results.
export function configureMonacoLoader(): void {
  if (typeof window === "undefined") return;
  const vs = new URL(monacoAssetPath, window.location.origin).href;
  loader.config({ paths: { vs } });
}

configureMonacoLoader();
