import { createContext, type RefObject } from "react";

// One unsaved buffer scoped to the current playground layout. Never serialize
// editor contents or keep them in a process-wide cache.
export type PlaygroundDraft = {
  identity: string;
  source: string;
  value: string;
};
export const PlaygroundDraftContext =
  createContext<RefObject<PlaygroundDraft | null> | null>(null);
