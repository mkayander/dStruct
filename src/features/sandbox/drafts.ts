import { z } from "zod";

import type { Job } from "./protocol";

export type Language = Job["language"];
export const caseLimit = 6;
const caseSchema = z.object({
  input: z.string().max(8192),
  stdin: z.string().max(4096),
  expected: z.string().max(4096).default(""),
});
const source = z.object({
  code: z.string().max(32768),
  entry: z.string().max(80),
  manual: z.boolean().optional(),
});
const draftSchema = source
  .extend({
    cases: z.array(caseSchema).min(1).max(caseLimit),
    selected: z.number().int().min(0),
  })
  .refine((value) => value.selected < value.cases.length);
const single = source
  .extend(caseSchema.shape)
  .transform(({ code, entry, manual, input, stdin, expected }) => ({
    code,
    entry,
    manual,
    cases: [{ input, stdin, expected }],
    selected: 0,
  }));
export type Draft = z.infer<typeof draftSchema>;
export type InputCase = z.infer<typeof caseSchema>;
export function changeCase(draft: Draft, patch: Partial<InputCase>) {
  return {
    cases: draft.cases.map((item, index) =>
      index === draft.selected ? { ...item, ...patch } : item,
    ),
  };
}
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
    cases: [{ input: "[[5, 2, 8, 1, 4]]", stdin: "", expected: "" }],
    selected: 0,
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
    cases: [{ input: "[[5, 2, 8, 1, 4]]", stdin: "", expected: "" }],
    selected: 0,
  },
};

export const blank: Draft = {
  entry: "",
  code: "",
  cases: [{ input: "[]", stdin: "", expected: "" }],
  selected: 0,
};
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
    if (raw && raw.length <= 800000) {
      // Older saved drafts have one inline case and no selection.
      const parsed = draftSchema.or(single).safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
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
