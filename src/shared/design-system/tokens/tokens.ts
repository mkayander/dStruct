import { obsidianTokens as legacy } from "../../lib/obsidianTokens";

// Plain values only. Keep this entry safe to import from renderers and server components.
export const tokens = {
  surface: "#070c18",
  panel: "#10192a",
  outline: "#28354c",
  secondary: "#b1bed3",
  text: "#f4f8ff",
  action: "#5bf4d1",
  "on-action": "#061e20",
  focus: "#ffba76",
  change: "#ff9846",
  path: "#fff1b1",
  frontier: "#42ffdf",
  "depth-near": "#77caff",
  "depth-far": "#bd91ff",
  positive: legacy.success,
  negative: legacy.error,
  warning: legacy.warning,
  "font-display": "var(--font-app-display), sans-serif",
  "font-body": "var(--font-app-sans), sans-serif",
  "font-mono": "ui-monospace, SFMono-Regular, Consolas, monospace",
  "space-sm": "8px",
  "space-md": "16px",
  "radius-control": "12px",
  "radius-stage": "22px",
  touch: "44px",
  "elevation-overlay": "0 20px 70px #0006",
  "motion-step": "85ms",
  "motion-quick": "160ms",
  "layer-consent": 1200,
  "layer-focus": 1600,
} as const;

export const spectrumStops = [
  "#00b9ab",
  "#15fcd2",
  "#26dcff",
  "#358cff",
  "#6b64ff",
  "#ad59ff",
  "#ed7cff",
] as const;
