import { isThemeName, SYSTEM_THEMES, ThemeName } from "./theme";

/** The page layout with its variant: "glass" is the Market layout with glass bubbles */
export type Look = "market" | "glass" | "classic";
export const toLook = (saved: string | undefined): Look => (saved === "classic" || saved === "glass" ? saved : "market");
/** The class of <main>, see globals.css */
export const LOOK_CLASS: Record<Look, string> = { market: "", glass: "glass", classic: "square" };

/** Remembered in a cookie as well, so that the server can draw the documentation in the same look */
export function saveLook(look: Look) {
  document.cookie = `look=${look}; path=/; max-age=${400 * 86_400}; samesite=lax`;
}
export const readCookie = (name: string) => document.cookie.split("; ").find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);

/** The saved theme, or the one that suits the computer */
export function savedTheme(): ThemeName {
  const saved = localStorage.getItem("theme");
  return isThemeName(saved) ? saved : matchMedia("(prefers-color-scheme: dark)").matches ? SYSTEM_THEMES.dark : SYSTEM_THEMES.light;
}
