/**
 * The site's light theme (Wada combination 2: Dark Tyrian Blue and Yellow Orange) and the
 * operator dashboard's status colours (combination 312, Raw Sienna, Carmine Red). Light only:
 * the guide reads the phone outdoors, in daylight. This file is the only place colours live.
 */
export const colors = {
  canvas: "#ffffff",
  surface: "#f4f6f7",
  surface2: "#e6ebed",
  ink: "#12354e", // Dark Tyrian Blue
  fg: "#34454c", // Slate Color
  muted: "#566a73",
  line: "#d3dbde",
  link: "#0b6a93",
  accent: "#f99d1b", // Yellow Orange
  accentFg: "#051230", // Deep Indigo
  onInk: "#ffffff",
  go: "#709390", // Artemesia Green
  caution: "#bb7125", // Raw Sienna
  noGo: "#a62c37", // Carmine Red
  warnBg: "#fff4e0",
  warnFg: "#7a4a00",
  warnLine: "#f0cf99",
  dangerBg: "#fdecec",
  dangerFg: "#9b1c1c",
  dangerLine: "#e9b4b4",
  track: "#d3dbde",
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export const radius = { sm: 8, md: 12, lg: 16 } as const;
