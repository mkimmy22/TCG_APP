/**
 * Literal colours for generated post images. Satori can't read CSS custom
 * properties, so these mirror the dark-mode tokens in app/globals.css
 * (card art reads best on dark). Keep the two in sync.
 */
export const POST_THEME = {
  canvas: "#0e0e11",
  surface: "#17171b",
  surface2: "#1f1f25",
  line: "#2a2a31",
  fg: "#f3f2ef",
  fg2: "#c9c7cf",
  muted: "#9d9ba6",
  accent: "#f2bb4f",
  onAccent: "#1b1405",
  warnBg: "#3a2b08",
  warnFg: "#f6d07c",
} as const;
