/**
 * Every color of the app. The page gets them as CSS variables (--color-page and so on), the chart uses them directly.
 * Lines need less contrast than text, so the chart has its own up and down.
 */
export interface Theme {
  name: string;
  dark: boolean;
  page: string; panel: string; raised: string; line: string; selected: string;
  ink: string; muted: string; accent: string; up: string; down: string;
  chart: { grid: string; rest: string; up: string; down: string };
  series: string[];
}

const LIGHT_SERIES = ["#a87900", "#7a4fd0", "#c2387f", "#177a34"];
const DARK_SERIES = ["#c8921a", "#9d7bf0", "#e0599c", "#35a552"];

export const THEMES = {
  light: {
    name: "Adriatic", dark: false, series: LIGHT_SERIES,
    page: "#dde7e9", panel: "#f7fafa", raised: "#e8efef", line: "#c6d3d6", selected: "#d5e4e8",
    ink: "#10262d", muted: "#506871", accent: "#0f5468", up: "#125eb5", down: "#ab3b16",
    chart: { grid: "#e8efef", rest: "#9fb0b5", up: "#1668c7", down: "#c74a22" },
  },
  paper: {
    name: "Paper", dark: false, series: LIGHT_SERIES,
    page: "#ebebea", panel: "#ffffff", raised: "#f3f3f2", line: "#d3d3d1", selected: "#dfe3e8",
    ink: "#18191b", muted: "#5c5e62", accent: "#1f3a5f", up: "#12703f", down: "#b92d33",
    chart: { grid: "#eeeeed", rest: "#a9abae", up: "#239a5a", down: "#bd1f30" },
  },
  karst: {
    name: "Karst", dark: false, series: LIGHT_SERIES,
    page: "#ebe4d8", panel: "#fcf9f3", raised: "#f3ede2", line: "#d8cdbc", selected: "#e8dac3",
    ink: "#2b2420", muted: "#69594d", accent: "#7a3b17", up: "#0b6470", down: "#ad332b",
    chart: { grid: "#f0e9dd", rest: "#b3a697", up: "#0078a0", down: "#c23d33" },
  },
  lavender: {
    name: "Lavender", dark: false, series: LIGHT_SERIES,
    page: "#e5e1ef", panel: "#fbfafe", raised: "#efecf6", line: "#cdc6dd", selected: "#dad2ec",
    ink: "#221c33", muted: "#5f5779", accent: "#553b9b", up: "#2458b8", down: "#a62a48",
    chart: { grid: "#eeebf5", rest: "#aaa3bd", up: "#2d63c8", down: "#c63b5d" },
  },
  dark: {
    name: "Night sea", dark: true, series: DARK_SERIES,
    page: "#0a161a", panel: "#132329", raised: "#1c3037", line: "#2b434b", selected: "#24414b",
    ink: "#e2ecee", muted: "#98afb6", accent: "#8fd0e3", up: "#6db1f7", down: "#f3926b",
    chart: { grid: "#1c3037", rest: "#56707a", up: "#4f9df0", down: "#e8754a" },
  },
  graphite: {
    name: "Graphite", dark: true, series: DARK_SERIES,
    page: "#0f1011", panel: "#1a1b1d", raised: "#26282b", line: "#3a3d41", selected: "#34383e",
    ink: "#e9eaeb", muted: "#a2a6ab", accent: "#f0c35a", up: "#4cc38a", down: "#f47f75",
    chart: { grid: "#26282b", rest: "#63676d", up: "#3fb57e", down: "#d64545" },
  },
  pine: {
    name: "Pine", dark: true, series: DARK_SERIES,
    page: "#0a1510", panel: "#12211a", raised: "#1c3026", line: "#2d473a", selected: "#26443a",
    ink: "#e3ede6", muted: "#9bb3a5", accent: "#a9dc8f", up: "#5cc9ad", down: "#f39468",
    chart: { grid: "#1b2e24", rest: "#587264", up: "#41ad91", down: "#e57c4d" },
  },
  teran: {
    name: "Teran", dark: true, series: DARK_SERIES,
    page: "#170b11", panel: "#24141d", raised: "#33202b", line: "#4c3240", selected: "#4a2b3b",
    ink: "#f1e6eb", muted: "#b79ca8", accent: "#f3a6bf", up: "#79b5f5", down: "#f58d63",
    chart: { grid: "#301e29", rest: "#7a5f6b", up: "#5d9fec", down: "#ea7647" },
  },
} satisfies Record<string, Theme>;
export type ThemeName = keyof typeof THEMES;
export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];
/** "system" is light or dark, like the computer */
export type ThemeChoice = ThemeName | "system";
export const isThemeName = (name: string | null): name is ThemeName => name !== null && Object.hasOwn(THEMES, name);

const VARIABLES = ["page", "panel", "raised", "line", "selected", "ink", "muted", "accent", "up", "down"] as const;
// The glass look mixes its own colors out of the solid ones
export const THEME_CSS = THEME_NAMES.map((id) => {
  const theme: Theme = THEMES[id];
  return `:root[data-theme="${id}"]{color-scheme:${theme.dark ? "dark" : "light"};${VARIABLES.map((v) => `--color-${v}:${theme[v]};--solid-${v}:${theme[v]}`).join(";")};--glow:${theme.dark ? 36 : 45}%;--shine:${theme.dark ? 16 : 75}%}`;
}).join("");

/** Colors are saved as a number, so that they suit every theme: four hues, then the same ones dashed */
export const SLOTS = 8;
export const SLOT_NAMES = [
  "Gold", "Violet", "Pink", "Green",
  "Gold, dashed", "Violet, dashed", "Pink, dashed", "Green, dashed",
];
export const INK = -1; // the main price
export const REST = -2; // lines beyond the palette

export const slotColor = (slot: number, theme: Theme) =>
  slot === INK ? theme.ink : slot === REST ? theme.chart.rest : theme.series[slot % 4];
export const isDashed = (slot: number) => slot >= 4;

// Drawings used to be saved with one of these colors
const FORMER = ["#d28e05", "#9887ef", "#e24d8b", "#0aac23", "#338ced", "#e76624"];
export const drawingSlot = (color: string) => (color.startsWith("#") ? Math.max(0, FORMER.indexOf(color)) : Number(color)) % 4;
