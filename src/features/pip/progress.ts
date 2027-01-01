export function parseProgress(raw: string | null) {
  try {
    const data = JSON.parse(raw ?? "null");
    if (
      Number.isInteger(data?.level) &&
      data.level >= 0 &&
      data.level < 8 &&
      Number.isInteger(data.mask) &&
      data.mask >= 0 &&
      data.mask <= 255
    )
      return { level: Number(data.level), mask: Number(data.mask) };
  } catch {
    /* Ignore incomplete writes. */
  }
}

export function progress(raw: string | null) {
  return parseProgress(raw) ?? { level: 0, mask: 0 };
}

export function nextGoal(level: number, mask: number) {
  for (let i = 1; i <= 8; i++) {
    const candidate = (level + i) % 8;
    if (!(mask & (1 << candidate))) return candidate;
  }
  return 0;
}
