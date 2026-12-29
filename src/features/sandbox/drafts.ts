import type { Job } from "./protocol";

export type Language = Job["language"];
export type Draft = Pick<Job, "code" | "entry" | "input" | "stdin"> & {
  manual?: boolean;
};
export type Drafts = Record<Language, Draft>;

export const initial: Drafts = {
  javascript: {
    code: `function sort(values) {
  for (let end = values.length; end > 1; end--) {
    for (let i = 1; i < end; i++) {
      if (values[i - 1] > values[i]) {
        const left = values[i - 1];
        values[i - 1] = values[i];
        values[i] = left;
      }
    }
  }
  return values;
}`,
    entry: "sort",
    input: "[[5, 2, 8, 1, 4]]",
    stdin: "",
  },
  python: {
    code: `def sort(values):
    for end in range(len(values), 1, -1):
        for i in range(1, end):
            if values[i-1] > values[i]:
                left = values[i-1]
                values[i-1] = values[i]
                values[i] = left
    return values`,
    entry: "sort",
    input: "[[5, 2, 8, 1, 4]]",
    stdin: "",
  },
};

export const blank: Draft = { entry: "", code: "", input: "[]", stdin: "" };
const buffers = new Map<string, Draft>();
function key(viewer: string | null, language: Language) {
  return "dstruct:draft:v1:" + JSON.stringify([viewer, "sandbox", language]);
}

export function remember(
  viewer: string | null,
  language: Language,
  draft: Draft,
) {
  const id = key(viewer, language);
  buffers.set(id, draft);
  // Avoid retaining unbounded user content on a shared browser.
  if (buffers.size > 4) buffers.delete(buffers.keys().next().value!);
}

export function persist(
  viewer: string | null,
  language: Language,
  draft?: Draft,
) {
  const id = key(viewer, language);
  try {
    if (draft) localStorage.setItem(id, JSON.stringify(draft));
    else localStorage.removeItem(id);
    return true;
  } catch {
    return false;
  }
}

export function restore(viewer: string | null, language: Language): Draft {
  const id = key(viewer, language);
  const buffer = buffers.get(id);
  if (buffer) return buffer;
  try {
    const raw = localStorage.getItem(id);
    if (raw && raw.length <= 300000) {
      const saved: unknown = JSON.parse(raw);
      if (
        saved &&
        typeof saved === "object" &&
        "code" in saved &&
        typeof saved.code === "string" &&
        saved.code.length <= 32768 &&
        "input" in saved &&
        typeof saved.input === "string" &&
        saved.input.length <= 8192 &&
        "entry" in saved &&
        typeof saved.entry === "string" &&
        saved.entry.length <= 80 &&
        "stdin" in saved &&
        typeof saved.stdin === "string" &&
        saved.stdin.length <= 4096
      )
        return {
          code: saved.code,
          input: saved.input,
          entry: saved.entry,
          stdin: saved.stdin,
          manual: "manual" in saved && saved.manual === true,
        };
    }
  } catch {
    /* Blocked storage and malformed records do not prevent editing. */
  }
  return initial[language];
}

export function download(language: Language, draft: Draft) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([draft.code], { type: "text/plain;charset=utf-8" }),
  );
  link.href = url;
  link.download = language === "javascript" ? "sandbox.js" : "sandbox.py";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
