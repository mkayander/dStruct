import { track } from "@vercel/analytics";

import { filterTelemetry } from "./filterTelemetry";

type Action =
  | "entry"
  | "demo"
  | "open"
  | "editor"
  | "run"
  | "result"
  | "inspect"
  | "edit"
  | "rerun"
  | "activated"
  | "daily_exact"
  | "daily_related"
  | "daily_none"
  | "open_exact"
  | "open_related";
type Source = "bundled" | "fallback" | "catalog" | "unknown";
type Language = "javascript" | "python" | "unknown";
type Outcome = "match" | "different" | "unchecked" | "error" | "unknown";
type Properties = {
  source: Source;
  language: Language;
  outcome: Outcome;
  entry: string;
  viewport: "small" | "large";
  seconds: number;
};
type Send = (action: Action, properties: Properties) => void;

// Each document gets at most one count per stage. No identifiers or persistent
// visit history. A hard reload is a new document and may count a repeat visitor.
export function createJourney(send: Send, clock: () => number) {
  const sent = new Set<Action>();
  let start = 0,
    entry = "",
    activated = false,
    ran = false,
    rendered = false,
    edited = false,
    inspected = false;
  let source: Source = "unknown",
    language: Language = "unknown",
    outcome: Outcome = "unknown";
  function reset() {
    sent.clear();
    entry = "";
    activated = ran = rendered = edited = inspected = false;
    source = "unknown";
    language = "unknown";
    outcome = "unknown";
  }
  function collect(
    action: Action,
    projectId?: string,
    lang?: string,
    result?: Outcome,
  ) {
    const safe = filterTelemetry({ url: location.href });
    if (!safe || navigator.webdriver) {
      reset();
      return;
    }
    const page = new URL(safe.url).pathname;
    if (!entry) {
      if (!["/", "/daily", "/projects", "/playground"].includes(page)) return;
      entry = page;
      start = clock();
    }
    const elapsed = Math.max(0, clock() - start);
    const report = (event: Action) => {
      if (sent.has(event)) return;
      sent.add(event);
      send(event, {
        entry,
        viewport: innerWidth < 760 ? "small" : "large",
        source,
        language,
        outcome,
        seconds: Math.min(121, Math.floor(elapsed / 1000)),
      });
    };
    report("entry");
    if (action === "entry") return;
    if (action === "editor" || action === "run") {
      source = projectId?.startsWith("studio:")
        ? "bundled"
        : projectId?.startsWith("offline:")
          ? "fallback"
          : projectId
            ? "catalog"
            : "unknown";
      language =
        lang === "python"
          ? "python"
          : lang === "javascript"
            ? "javascript"
            : "unknown";
    }
    if (action === "run") {
      if (edited) report("rerun");
      ran = true;
      rendered = false;
      edited = false;
      inspected = false;
      outcome = "unknown";
    }
    if (action === "edit") {
      if (!ran) return;
      edited = true;
    }
    if (action === "result") {
      if (!ran) return;
      outcome = result ?? "unknown";
      rendered = outcome !== "error";
    }
    if (action === "inspect") {
      if (!ran) return;
      inspected = true;
    }
    report(action);
    if (!activated && inspected && rendered && elapsed <= 120000) {
      activated = true;
      report("activated");
    }
  }
  return { collect, reset };
}

const journey = createJourney(
  (stage, properties) => track("playback_" + stage, properties),
  () => performance.now(),
);
export function recordJourney(...args: Parameters<typeof journey.collect>) {
  if (
    process.env.NEXT_PUBLIC_DSTRUCT_JOURNEY !== "1" ||
    typeof window === "undefined"
  )
    return;
  try {
    journey.collect(...args);
  } catch {
    journey.reset();
  }
}
export const resetJourney = journey.reset;
