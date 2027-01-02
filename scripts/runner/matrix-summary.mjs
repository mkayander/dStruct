// Compare diagnostics inside the browser. Never return error text or guest values.
export function compareFailures(baseline, recorded) {
  if (baseline.result || recorded.result) return null;
  const left = baseline.failure;
  const right = recorded.failure;
  if (!(left instanceof Error) || !(right instanceof Error)) return "unknown";
  return left.name === right.name && left.message === right.message
    ? "same"
    : "different";
}

export function timing(rows, field) {
  const samples = rows
    .map((row) => row[field])
    .filter(Number.isFinite)
    .sort((left, right) => left - right);
  return {
    count: samples.length,
    p95: samples.length
      ? Math.round(samples[Math.ceil(samples.length * 0.95) - 1])
      : null,
  };
}
