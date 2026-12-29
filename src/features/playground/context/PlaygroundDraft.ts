import { createContext, type RefObject } from "react";

export type PlaygroundDraft = {
  identity: string;
  source: string;
  value: string;
};

type DraftRef = RefObject<PlaygroundDraft | null>;

export const PlaygroundDraftContext = createContext<DraftRef | null>(null);

export function draftKey(
  viewer: string | null,
  project: string,
  solution: string,
  language: string,
) {
  return (
    "dstruct:draft:v1:" + JSON.stringify([viewer, project, solution, language])
  );
}

// Keep the current buffer in the layout only when browser storage fails.
export function readDraft(buffer: DraftRef, identity: string, source: string) {
  const pending = buffer.current;
  if (pending?.identity === identity && pending.source === source)
    return { value: pending.value, persisted: false };

  try {
    const raw = window.localStorage.getItem(identity);
    if (!raw) return null;
    const saved: unknown = JSON.parse(raw);
    if (
      saved &&
      typeof saved === "object" &&
      "source" in saved &&
      saved.source === source &&
      "value" in saved &&
      typeof saved.value === "string" &&
      saved.value !== source
    )
      return { value: saved.value, persisted: true };
  } catch {
    // Invalid records and disabled storage must not block opening the editor.
  }
  return null;
}

export function writeDraft(buffer: DraftRef, draft: PlaygroundDraft) {
  const { identity, source, value } = draft;
  try {
    if (source === value) window.localStorage.removeItem(identity);
    else
      window.localStorage.setItem(identity, JSON.stringify({ source, value }));
    if (buffer.current?.identity === identity) buffer.current = null;
    return true;
  } catch {
    buffer.current = draft;
    return false;
  }
}

// A server response may arrive after another edit. Keep that edit relative
// to the newly saved revision, and clear only the acknowledged contents.
export function acknowledgeDraft(buffer: DraftRef, draft: PlaygroundDraft) {
  const { identity, source, value } = draft;
  const current = readDraft(buffer, identity, source);
  if (current)
    writeDraft(buffer, { identity, source: value, value: current.value });
}
