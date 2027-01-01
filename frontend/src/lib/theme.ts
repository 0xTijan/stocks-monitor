import { Text } from "@/lib/language";

/**
 * Every color of the app. The page gets them as CSS variables (--color-page and so on), the chart uses them directly.
 * Lines need less contrast than text, so the chart has its own up and down.
 */
export interface Theme {
  name: Text;
  dark: boolean;
  page: string; panel: string; raised: string; line: string; selected: string;
  ink: string; muted: string; accent: string; up: string; down: string;
  chart: { grid: string; rest: string; up: string; down: string };
  series: string[];
  /** A drawing behind the page, faint enough to read text on it */
  pattern?: string;
  /** Font of the headings */
  font?: string;
  /** Strength of the colored light of the glass look, in percent. Loud pages need less of it. */
  glow?: number;
}

const MONO = "'Geist Mono Variable', monospace";
const svg = (width: number, height: number, content: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${content}</svg>`)}")`;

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
  black: {
    name: "Black", dark: true, series: DARK_SERIES,
    page: "#000000", panel: "#0a0a0b", raised: "#1a1a1d", line: "#2c2c30", selected: "#1d2942",
    ink: "#e6e6e8", muted: "#9a9aa2", accent: "#6c9bff", up: "#2cc0a0", down: "#ff6673",
    chart: { grid: "#17171a", rest: "#5d5d66", up: "#089981", down: "#f23645" },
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
  soca: {
    name: "Soča", dark: false, series: LIGHT_SERIES,
    page: "#9fe6da", panel: "#effdf9", raised: "#daf5ee", line: "#8fcfc4", selected: "#c0ece3",
    ink: "#05302f", muted: "#2a5a57", accent: "#00564c", up: "#004f80", down: "#96220f",
    chart: { grid: "#dcf3ed", rest: "#8db5ae", up: "#0072b8", down: "#cf4a1e" },
    glow: 18,
    pattern: svg(48, 16, `<path d="M0 8q12-9 24 0t24 0" fill="none" stroke="#b3eee4" stroke-width="2"/>`),
  },
  honey: {
    name: "Honeycomb", dark: false, series: ["#9a6a00", "#7a4fd0", "#c2387f", "#177a34"],
    page: "#ffcf24", panel: "#fffbe8", raised: "#fff2bf", line: "#dfb52a", selected: "#ffe47a",
    ink: "#1c1400", muted: "#594500", accent: "#2b1d00", up: "#0b5a3e", down: "#a01d2c",
    chart: { grid: "#fbf0cc", rest: "#b8a363", up: "#0078a0", down: "#c22f2a" },
    glow: 18,
    pattern: svg(28, 48, `<path d="M14 0v8M14 8L0 16v16l14 8 14-8V16zM14 40v8" fill="none" stroke="#ffdc5c" stroke-width="2"/>`),
  },
  riso: {
    name: "Riso", dark: false, series: LIGHT_SERIES,
    page: "#ffb3cf", panel: "#fff6f1", raised: "#ffe4ea", line: "#ee95b6", selected: "#ffd0df",
    ink: "#1b2478", muted: "#4a3a80", accent: "#2230a8", up: "#1b3cad", down: "#9c0030",
    chart: { grid: "#fbe3e6", rest: "#b79fc0", up: "#2f55e0", down: "#e0304f" },
    glow: 18,
    pattern: svg(12, 12, `<g fill="#ffa3c4"><circle cx="3" cy="3" r="1.7"/><circle cx="9" cy="9" r="1.7"/></g>`),
  },
  spritz: {
    name: "Spritz", dark: false, series: LIGHT_SERIES,
    page: "#ffa866", panel: "#fff6ec", raised: "#ffe8d3", line: "#e58f55", selected: "#ffd6ae",
    ink: "#3a0d3f", muted: "#5f2750", accent: "#6a1259", up: "#0b4a5a", down: "#8c0d1c",
    chart: { grid: "#fbe8d6", rest: "#c39d92", up: "#0079a6", down: "#cf2f3a" },
    glow: 18,
    pattern: svg(72, 72, `<g fill="none" stroke="#ffbd8c" stroke-width="2"><circle cx="16" cy="18" r="8"/><circle cx="50" cy="38" r="12"/><circle cx="24" cy="56" r="4"/><circle cx="60" cy="8" r="3"/></g>`),
  },
  blueprint: {
    name: "Blueprint", dark: true, series: ["#ffd23a", "#a9a6ff", "#ffa3b8", "#8ce87a"],
    page: "#0a2c8c", panel: "#0f38a8", raised: "#1a45b8", line: "#4a72d8", selected: "#214ec0",
    ink: "#ffffff", muted: "#c8d6ff", accent: "#ffe45c", up: "#9af0ff", down: "#ffc2ab",
    chart: { grid: "#2349b8", rest: "#7f9be8", up: "#6fe0ff", down: "#ff9a70" },
    glow: 22, font: MONO,
    pattern: svg(80, 80, `<path d="M20 0v80M40 0v80M60 0v80M0 20h80M0 40h80M0 60h80" stroke="#12359a"/><path d="M0 0h80M0 0v80" stroke="#2149b4" stroke-width="2"/>`),
  },
  phosphor: {
    name: "Phosphor", dark: true, series: ["#e0b84a", "#a98bff", "#f069b0", "#7fe8d0"],
    page: "#020a04", panel: "#05140a", raised: "#0b2413", line: "#1d4a2b", selected: "#10391f",
    ink: "#b6ffc4", muted: "#6fd08b", accent: "#39ff6a", up: "#4dff88", down: "#ffb000",
    chart: { grid: "#0c2314", rest: "#3c7a50", up: "#3dff7a", down: "#e07a00" },
    glow: 22, font: MONO,
    pattern: "repeating-linear-gradient(#020a04 0 2px, #07180c 2px 4px)",
  },
  neon: {
    name: "Neon", dark: true, series: ["#e6a51f", "#a583ff", "#ff62b0", "#3fcf7a"],
    page: "#150033", panel: "#210a4a", raised: "#33156a", line: "#55308f", selected: "#45208a",
    ink: "#fbeaff", muted: "#c9aeea", accent: "#ff9aea", up: "#3ff2ff", down: "#ffa27a",
    chart: { grid: "#301560", rest: "#7d5bb0", up: "#19c3e6", down: "#ff6f52" },
    glow: 22,
    pattern: "linear-gradient(#0d0024, #2a0752 60%, #4a0f63)",
  },
  licitar: {
    name: "Licitar", dark: true, series: ["#ffe066", "#a9a6ff", "#ffa3b8", "#8ce87a"],
    page: "#6b0615", panel: "#870d20", raised: "#9a172b", line: "#c04a5b", selected: "#9c1f34",
    ink: "#fff6ec", muted: "#ffcfc8", accent: "#ffe9a8", up: "#b8ffe0", down: "#ffc65c",
    chart: { grid: "#9b1d31", rest: "#d27c86", up: "#8ff0d0", down: "#ffb13d" },
    glow: 22,
    pattern: svg(44, 44, `<g fill="#7d1022"><path d="M11 17l-6-6a3.6 3.6 0 0 1 6-4 3.6 3.6 0 0 1 6 4z"/><path d="M33 39l-6-6a3.6 3.6 0 0 1 6-4 3.6 3.6 0 0 1 6 4z"/></g>`),
  },
  whitegold: {
    name: "White gold", dark: false, series: LIGHT_SERIES,
    page: "#f3e3b3", panel: "#ffffff", raised: "#faf4e2", line: "#d8bd74", selected: "#f3e5ba",
    ink: "#2a2008", muted: "#665220", accent: "#6f5000", up: "#13603c", down: "#9c2626",
    chart: { grid: "#f5eedb", rest: "#c2b48c", up: "#12a06c", down: "#a8202a" },
    glow: 18,
    pattern: "linear-gradient(115deg, #f8eecd, #eed794 28%, #fcf6e2 48%, #eed794 72%, #f8eecd)",
  },
  blackgold: {
    name: "Black gold", dark: true, series: DARK_SERIES,
    page: "#080705", panel: "#14110b", raised: "#231d10", line: "#57471b", selected: "#3a2f12",
    ink: "#f8eed2", muted: "#bfab75", accent: "#ecc654", up: "#62cfa0", down: "#ff9077",
    chart: { grid: "#231d10", rest: "#7b6a3a", up: "#22b3a0", down: "#d9432f" },
    glow: 22,
    pattern: svg(48, 24, `<g fill="none" stroke="#1d180b" stroke-width="1.5"><path d="M0 24a24 24 0 0 1 48 0M8 24a16 16 0 0 1 32 0M16 24a8 8 0 0 1 16 0M-24 12a24 24 0 0 1 48 0M24 12a24 24 0 0 1 48 0"/></g>`),
  },
} satisfies Record<string, Theme>;
export type ThemeName = keyof typeof THEMES;
export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];
/** The theme until another is chosen: one for a light computer, one for a dark one */
export const SYSTEM_THEMES = { light: "light", dark: "black" } as const satisfies Record<string, ThemeName>;
/** "system" is one of the two above, like the computer */
export type ThemeChoice = ThemeName | "system";
export const isThemeName = (name: string | null): name is ThemeName => name !== null && Object.hasOwn(THEMES, name);

const VARIABLES = ["page", "panel", "raised", "line", "selected", "ink", "muted", "accent", "up", "down"] as const;
// The glass look mixes its own colors out of the solid ones
export const THEME_CSS = THEME_NAMES.map((id) => {
  const theme: Theme = THEMES[id];
  return `:root[data-theme="${id}"]{color-scheme:${theme.dark ? "dark" : "light"};${VARIABLES.map((v) => `--color-${v}:${theme[v]};--solid-${v}:${theme[v]}`).join(";")};${theme.series.slice(0, 4).map((c, i) => `--series-${i + 1}:${c}`).join(";")};--glow:${theme.glow ?? (theme.dark ? 36 : 45)}%;--shine:${theme.dark ? 16 : 75}%${theme.font ? `;--font-display:${theme.font}` : ""}}`
    + (theme.pattern ? `:root[data-theme="${id}"] main:not(.glass){background-image:${theme.pattern}}` : "");
}).join("");

/** Colors are saved as a number, so that they suit every theme: four hues, then the same ones dashed */
export const SLOTS = 8;
export const SLOT_NAMES: Text[] = [
  "Gold", "Violet", "Pink", "Green",
  "Gold, dashed", "Violet, dashed", "Pink, dashed", "Green, dashed",
];
export const INK = -1; // the main price
export const REST = -2; // lines beyond the palette

export const slotColor = (slot: number, theme: Theme) =>
  slot === INK ? theme.ink : slot === REST ? theme.chart.rest : theme.series[slot % 4];
// Slices of a pie: eight hues in an order where neighbors differ, also for color-blind readers
const LIGHT_SLICES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const DARK_SLICES = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];
const BRIGHT_SLICES = ["#79b8ff", "#ff9a4d", "#35d9c0", "#ffe680", "#ff8fc8", "#6fd872", "#c4b2ff", "#ff8a80"];
export const sliceColors = (theme: Theme) =>
  // strong colors behind the pie need brighter slices
  theme.name === "Blueprint" || theme.name === "Licitar" ? BRIGHT_SLICES : theme.dark ? DARK_SLICES : LIGHT_SLICES;
export const isDashed = (slot: number) => slot >= 4;

// Drawings used to be saved with one of these colors
const FORMER = ["#d28e05", "#9887ef", "#e24d8b", "#0aac23", "#338ced", "#e76624"];
export const drawingSlot = (color: string) => (color.startsWith("#") ? Math.max(0, FORMER.indexOf(color)) : Number(color)) % 4;
