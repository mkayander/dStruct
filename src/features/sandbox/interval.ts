import type { TraceStep } from "./replay";
import { container } from "./values";

type Visit = {
  frame: number;
  line: number;
  low: string;
  high: string;
  left: number;
  right: number;
  visits: number[];
};

// Only accept an ordinary while comparison followed immediately by a
// statement in its body. QuickJS omits unchanged condition snapshots. A
// completed body statement provides evidence of entry in both languages.
function site(header: string, body: string) {
  if (header.length > 300 || body.length > 300) return;
  const match =
    /^\s*while\s*(\()?\s*([a-zA-Z_$][\w$]*)\s*<=?\s*([a-zA-Z_$][\w$]*)\s*(?:(?:&&\s*|and\s+)[\w$]+\s*<\s*\d+\s*)?(\)\s*\{|:)\s*$/.exec(
      header,
    );
  if (!match || !!match[1] !== match[4]!.includes(")") || match[2] === match[3])
    return;
  if (!/^\s*(?:(?:var|let|const)\s+)?[a-zA-Z_$][\w$]*\s*=[^=]/.test(body))
    return;
  return { low: match[2]!, high: match[3]! };
}

export function interval(steps: readonly TraceStep[], code: readonly string[]) {
  // Protocol 3 deliberately records no clock or loop IDs. Keep at most
  // one candidate, and report only matching observed values at this line.
  let candidate: Visit | undefined;
  let found: Visit | undefined;
  for (const [index, step] of steps.entries()) {
    const { event, changes } = step;
    const active = step.frames.at(-1);
    if (
      step.partial ||
      event.kind === "gap" ||
      event.kind === "exception" ||
      changes.some((change) => change.kind === "unavailable")
    )
      return;
    if (
      !active ||
      event.kind !== "line" ||
      event.phase !== "after" ||
      event.frame !== active.id ||
      !event.bindings
    ) {
      candidate = undefined;
      continue;
    }
    if (
      changes.some(
        (change) =>
          container(change.before?.value) || container(change.after?.value),
      )
    )
      candidate = undefined;
    if (
      candidate &&
      (candidate.frame !== active.id ||
        !active.locals.some((item) => item.id === candidate?.low) ||
        !active.locals.some((item) => item.id === candidate?.high) ||
        changes.some(
          (change) =>
            change.id === candidate?.low || change.id === candidate?.high,
        ))
    )
      candidate = undefined;
    const line = event.line;
    const body = code[line - 1] ?? "";
    const bounds = site(code[line - 2] ?? "", body);
    if (!bounds) continue;
    const low = active.locals.find((item) => item.name === bounds.low);
    const high = active.locals.find((item) => item.name === bounds.high);
    if (
      !low ||
      !high ||
      event.bindings[low.name] !== low.id ||
      event.bindings[high.name] !== high.id ||
      typeof low.value !== "number" ||
      typeof high.value !== "number" ||
      !Number.isSafeInteger(low.value) ||
      !Number.isSafeInteger(high.value) ||
      low.value >= high.value
    ) {
      candidate = undefined;
      continue;
    }
    if (event.column && event.column !== body.search(/\S/) + 1) continue;
    const prior = candidate;
    if (
      prior &&
      prior.line === line &&
      prior.low === low.id &&
      prior.high === high.id &&
      prior.left === low.value &&
      prior.right === high.value
    ) {
      prior.visits.push(index);
      if (prior.visits.length === 3) {
        found ??= { ...prior, low: low.name, high: high.name };
        candidate = undefined;
      }
    } else
      candidate = {
        frame: active.id,
        line,
        low: low.id,
        high: high.id,
        left: low.value,
        right: high.value,
        visits: [index],
      };
  }
  return found;
}
