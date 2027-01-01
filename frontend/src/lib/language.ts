import { SL, SL_DATA, SL_ERRORS } from "./sl";

export type Language = "en" | "sl";
/** Every text of the app, written in English. The Slovenian one is looked up in sl.ts. */
export type Text = keyof typeof SL;

export const LANGUAGES: { value: Language; name: string }[] = [{ value: "en", name: "English" }, { value: "sl", name: "Slovenščina" }];

// The server writes the saved choice into <html lang>
let language: Language = typeof document !== "undefined" && document.documentElement.lang === "sl" ? "sl" : "en";
export const getLanguage = () => language;

/** Remembered in a cookie, because the server also needs it for the documentation */
export function setLanguage(next: Language) {
  language = next;
  document.documentElement.lang = next;
  document.cookie = `language=${next}; path=/; max-age=${400 * 86_400}; samesite=lax`;
}

/** A text in the chosen language, with values in the place of {names} */
export function t(text: Text, values?: Record<string, string | number>, as = language): string {
  const found: string = as === "sl" ? SL[text] : text;
  return values ? found.replace(/\{(\w+)\}/g, (all, name) => (name in values ? String(values[name]) : all)) : found;
}

/** Names that come from the database, such as countries and sectors. Unknown ones stay as they are. */
export const tData = (name: string): string => (language === "sl" ? SL_DATA[name.toLowerCase()] ?? name : name);

/** Messages of the backend and of the script engine, which only speak English */
export function tError(message: string): string {
  if (language !== "sl") return message;
  if (message in SL) return SL[message as Text];
  for (const [pattern, text] of SL_ERRORS) {
    const match = message.match(pattern);
    // a message can hold another one: "In your indicator calm: ..."
    if (match) return text.replace(/\$(\d)/g, (_, n) => (n === "2" && message.startsWith("In your indicator") ? tError(match[2]) : match[n] ?? ""));
  }
  return message;
}

/** "3 shares" with the right ending. `of` asks for the form after a verb, which differs in Slovenian. */
export function shareWord(n: number, of = false): string {
  if (language === "en") return n === 1 ? "share" : "shares";
  const last = Number.isInteger(n) ? n % 100 : 3; // "1,5 delnice"
  return last === 1 ? (of ? "delnico" : "delnica") : last === 2 ? "delnici" : last === 3 || last === 4 ? "delnice" : "delnic";
}

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** For searching: "č" is found with "c" too */
export const simple = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
