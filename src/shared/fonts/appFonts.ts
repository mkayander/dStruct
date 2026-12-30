import { Inter, Space_Grotesk } from "next/font/google";

// `variable` must be string literals (Turbopack/next/font compile-time check).
// Keep names in sync with `FONT_VAR_SANS` / `FONT_VAR_DISPLAY` in `fontVariables.ts`.
/** Body / UI sans — loaded via next/font (no extra Google Fonts `<link>`). */
export const fontSans = Inter({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  variable: "--font-app-sans",
});

/** Display / headings — weights for headings and the wordmark. */
export const fontDisplay = Space_Grotesk({
  weight: ["500", "700"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-app-display",
});

/**
 * RootHtmlShell sets the variables on the document element.
 * Keep the app layout import for client-side font styles.
 */
export const fontVariableClassNames = `${fontSans.variable} ${fontDisplay.variable}`;
