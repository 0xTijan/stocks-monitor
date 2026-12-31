"use client";

import { ReactNode } from "react";
import { ThemeChoice } from "@/lib/theme";
import { Dialog, Icon } from "./ui";

export type PageLayout = "market" | "classic";

const THEMES: { value: ThemeChoice; name: string }[] = [
  { value: "system", name: "Same as my computer" }, { value: "light", name: "Light" }, { value: "dark", name: "Dark" },
];

/** Small drawings of the two pages */
const PREVIEWS: Record<PageLayout, ReactNode> = {
  market: (
    <>
      <path className="stroke-line" d="M6 27h108" />
      {[14, 27, 36, 49, 60, 68, 81, 92, 103].map((x, i) => <circle key={x} className="fill-accent" cx={x} cy={[14, 19, 11, 17, 12, 20, 14, 18, 12][i]} r={3.2} />)}
      <rect className="fill-raised" x={34} y={32} width={86} height={43} rx={5} />
      {[36, 44, 52, 60, 68].map((y) => <path key={y} className="stroke-muted" d={`M6 ${y}h21`} />)}
      <path className="stroke-ink" strokeWidth={2.5} d="M41 40h52" />
      <path className="stroke-up" strokeWidth={2} d="M41 67l14-9 12 4 16-11 14 5 16-9" />
    </>
  ),
  classic: (
    <>
      <path className="stroke-ink" strokeWidth={2.5} d="M6 7h14M26 7h6M36 7h6M46 7h6M60 7h16" />
      <path className="stroke-line" d="M0 13h120M12 13v62M90 13v62" />
      {[21, 29, 37, 45, 53].map((y) => <circle key={y} className="fill-muted" cx={6} cy={y} r={1.8} />)}
      {[21, 29, 37, 45, 53, 61, 69].map((y) => <path key={y} className="stroke-muted" d={`M95 ${y}h20`} />)}
      <path className="stroke-up" strokeWidth={2} d="M17 62l14-16 12 7 16-20 14 8 12-14" />
    </>
  ),
};
const LAYOUTS: { value: PageLayout; name: string; about: string }[] = [
  { value: "market", name: "Market", about: "All companies on one line, and the chart as a sentence" },
  { value: "classic", name: "Classic", about: "The chart first, with a toolbar and drawing tools" },
];

const choice = "has-checked:border-accent has-checked:bg-selected has-focus-visible:outline-2 cursor-pointer rounded-xl border-2 border-line outline-accent hover:border-muted";

export default function Settings({ layout, theme, onLayout, onTheme, onClose }: {
  layout: PageLayout;
  theme: ThemeChoice;
  onLayout: (l: PageLayout) => void;
  onTheme: (t: ThemeChoice) => void;
  onClose: () => void;
}) {
  return (
    <Dialog title="Settings" onClose={onClose}>
      <div className="flex flex-col gap-6 overflow-y-auto p-4 text-sm">
        <fieldset>
          <legend className="mb-2 font-semibold">Page layout</legend>
          <div className="grid grid-cols-2 gap-3">
            {LAYOUTS.map((l) => (
              <label key={l.value} className={`${choice} p-2.5`}>
                <input type="radio" name="layout" className="sr-only" checked={l.value === layout} onChange={() => onLayout(l.value)} />
                <svg viewBox="0 0 120 75" fill="none" strokeWidth={1.2} strokeLinecap="round" aria-hidden className="w-full rounded-md border border-line bg-panel">{PREVIEWS[l.value]}</svg>
                <span className="mt-2 block font-semibold">{l.name}</span>
                <span className="block text-xs text-muted">{l.about}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 font-semibold">Theme</legend>
          <div className="flex flex-wrap gap-2">
            {THEMES.map((t) => (
              <label key={t.value} className={`${choice} px-3 py-1.5`}>
                <input type="radio" name="theme" className="sr-only" checked={t.value === theme} onChange={() => onTheme(t.value)} />{t.name}
              </label>
            ))}
          </div>
        </fieldset>
        <section>
          <h3 className="mb-2 font-semibold">Documentation</h3>
          <ul className="space-y-1">
            {[["/docs#guide", "Guide", "What everything does, and the keyboard keys"], ["/docs#custom-financial-scripting-language-documentation", "Script language", "Every command, indicator and example"]].map(([href, name, about]) => (
              <li key={href}>
                <a href={href} target="_blank" className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-raised">
                  <Icon name="book" /><span><span className="block font-medium">{name}</span><span className="block text-xs text-muted">{about}</span></span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Dialog>
  );
}
