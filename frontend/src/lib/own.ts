// Indicators and scripts that the user saved. The indicators are kept here as well as in the page, because every script that runs may use them.

export interface OwnIndicator {
  id: string;
  /** What scripts call it */
  name: string;
  about: string;
  /** Its definition in the script language, such as `calm(n=13) = BBWP(n, 252) < 20` */
  code: string;
  /** With their usual value, if it is a number */
  params: { name: string; value: number | null }[];
  /** Has a value for every candle, so the menu of the indicators can draw it */
  drawable: boolean;
}

export interface OwnScript {
  id: string;
  name: string;
  about: string;
  code: string;
  /** Tell the user when a company starts to match, or also when it stops. See news.ts. */
  watch?: "in" | "both";
  /** What it finds is one of the lists of companies */
  list?: boolean;
  /** What it finds is shown on the portfolio page */
  report?: boolean;
}

let own: OwnIndicator[] = [];
export const ownIndicators = () => own;
export const setOwnIndicators = (next: OwnIndicator[]) => { own = next; };

/** A script with spaces in place of comments and texts in quotes, so that every other part stays where it is */
export const bare = (script: string) => script.replace(/"[^"]*"|#.*/g, (part) => " ".repeat(part.length));

const words = (code: string) => new Set(bare(code).match(/[\p{L}\p{N}_]+/gu));

/** The saved indicators that a script uses, also through each other */
export function ownIn(script: string): OwnIndicator[] {
  const found = new Set<OwnIndicator>();
  const look = (code: string) => {
    const used = words(code);
    for (const x of own) {
      if (found.has(x) || !used.has(x.name)) continue;
      found.add(x);
      look(x.code);
    }
  };
  look(script);
  return [...found];
}

/** Puts a text on the clipboard. Returns false if the browser doesn't allow it. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // a phone that opens the app over the network has no navigator.clipboard
    const field = document.createElement("textarea");
    field.value = text;
    field.style.cssText = "position:fixed;opacity:0";
    // an open window blocks everything outside of it
    const before = document.activeElement as HTMLElement | null;
    (before?.closest("dialog") ?? document.body).append(field);
    field.select();
    const done = document.execCommand("copy");
    field.remove();
    before?.focus();
    return done;
  }
}
