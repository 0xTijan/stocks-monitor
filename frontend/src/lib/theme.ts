/** Colors of the chart, which can't use CSS variables. Text needs more contrast than lines, so up and down differ a little from globals.css. */
export type ThemeName = "light" | "dark";
export type ThemeChoice = ThemeName | "system";

export const THEMES = {
  light: {
    panel: "#f7fafa", ink: "#10262d", muted: "#506871", line: "#c6d3d6", grid: "#e8efef", rest: "#9fb0b5",
    up: "#1668c7", down: "#c74a22", series: ["#a87900", "#7a4fd0", "#c2387f", "#177a34"],
  },
  dark: {
    panel: "#132329", ink: "#e2ecee", muted: "#90a7ae", line: "#2b434b", grid: "#1c3037", rest: "#56707a",
    up: "#4f9df0", down: "#e8754a", series: ["#c8921a", "#9d7bf0", "#e0599c", "#35a552"],
  },
};
export type Theme = (typeof THEMES)[ThemeName];

/** Colors are saved as a number, so that they suit both themes: four hues, then the same ones dashed */
export const SLOTS = 8;
export const SLOT_NAMES = [
  "Gold", "Violet", "Pink", "Green",
  "Gold, dashed", "Violet, dashed", "Pink, dashed", "Green, dashed",
];
export const INK = -1; // the main price
export const REST = -2; // lines beyond the palette

export const slotColor = (slot: number, theme: Theme) =>
  slot === INK ? theme.ink : slot === REST ? theme.rest : theme.series[slot % 4];
export const isDashed = (slot: number) => slot >= 4;

// Drawings used to be saved with one of these colors
const FORMER = ["#d28e05", "#9887ef", "#e24d8b", "#0aac23", "#338ced", "#e76624"];
export const drawingSlot = (color: string) => (color.startsWith("#") ? Math.max(0, FORMER.indexOf(color)) : Number(color)) % 4;
