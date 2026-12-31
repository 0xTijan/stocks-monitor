"use client";

import { ReactNode, useState } from "react";
import { Theme, THEME_NAMES, ThemeChoice, ThemeName, THEMES } from "@/lib/theme";
import PhoneDialog from "./PhoneDialog";
import { Button, Dialog, Icon } from "./ui";

export type PageLayout = "market" | "classic";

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

/** A little chart in the colors of a theme */
function ThemePreview({ theme }: { theme: ThemeName }) {
  const t: Theme = THEMES[theme];
  const candles = [[22, 12, 1], [17, 10, 1], [19, 9, 0], [12, 12, 1], [15, 11, 0], [8, 13, 1]];
  return (
    <svg viewBox="0 0 100 48" aria-hidden className="block w-full" style={{ backgroundColor: t.page, backgroundImage: t.pattern }}>
      <path d="M22 48V12a5 5 0 0 1 5-5h73v41z" fill={t.panel} />
      <path d="M5 15h11M5 23h11M5 31h11" stroke={t.muted} strokeWidth={2} strokeLinecap="round" />
      <circle cx={8} cy={5} r={2.2} fill={t.accent} />
      {candles.map(([y, h, up], i) => (
        <rect key={i} x={33 + i * 10} y={y + 6} width={5} height={h} strokeWidth={1.4}
          fill={up ? t.panel : t.chart.down} stroke={up ? t.chart.up : t.chart.down} />
      ))}
      <path d="M31 40c14 0 18-9 30-10s18-3 30-9" fill="none" stroke={t.series[0]} strokeWidth={1.8} strokeLinecap="round" />
    </svg>
  );
}

const choice = "has-checked:border-accent has-checked:bg-selected has-focus-visible:outline-2 cursor-pointer rounded-xl border-2 border-line outline-accent hover:border-muted";

export default function Settings({ layout, glass, marks, theme, onLayout, onGlass, onMarks, onTheme, onResetSizes, onClose }: {
  layout: PageLayout;
  glass: boolean;
  marks: boolean;
  theme: ThemeChoice;
  onGlass: (on: boolean) => void;
  onMarks: (on: boolean) => void;
  onLayout: (l: PageLayout) => void;
  onTheme: (t: ThemeChoice) => void;
  /** Missing when every part has its normal size */
  onResetSizes?: () => void;
  onClose: () => void;
}) {
  const [phone, setPhone] = useState(false);
  return (
    <>
    <Dialog title="Settings" onClose={onClose} wide>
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
          <label className={`mt-3 flex items-center justify-between gap-4 rounded-xl border-2 border-line px-3 py-2 ${layout === "market" ? "cursor-pointer hover:border-muted" : "opacity-50"}`}>
            <span><span className="block font-semibold">Glass bubbles</span><span className="block text-xs text-muted">{layout === "market" ? "See-through, rounder and shinier. Works with every theme." : "Only for the Market layout"}</span></span>
            <input type="checkbox" role="switch" className="switch" checked={glass} disabled={layout !== "market"} onChange={(e) => onGlass(e.target.checked)} />
          </label>
          <label className="mt-3 flex cursor-pointer items-center justify-between gap-4 rounded-xl border-2 border-line px-3 py-2 hover:border-muted">
            <span><span className="block font-semibold">My trades on the chart</span><span className="block text-xs text-muted">Purchases, sales, dividends and your average price, from the portfolio</span></span>
            <input type="checkbox" role="switch" className="switch" checked={marks} onChange={(e) => onMarks(e.target.checked)} />
          </label>
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs text-muted">Drag the lines between the parts of the page to resize them.</p>
            <Button className="border border-line" disabled={!onResetSizes} onClick={onResetSizes}>Reset sizes</Button>
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 font-semibold">Theme</legend>
          <label className={`${choice} block px-3 py-2`}>
            <input type="radio" name="theme" className="sr-only" checked={theme === "system"} onChange={() => onTheme("system")} />
            Same as my computer <span className="text-muted">({THEMES.light.name} or {THEMES.dark.name})</span>
          </label>
          {[false, true].map((dark) => (
            <div key={String(dark)} role="group" aria-label={dark ? "Dark" : "Light"} className="mt-3">
              <p className="mb-1.5 text-xs text-muted">{dark ? "Dark" : "Light"}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {THEME_NAMES.filter((id) => THEMES[id].dark === dark).map((id) => (
                  <label key={id} className={`${choice} overflow-hidden`}>
                    <input type="radio" name="theme" className="sr-only" checked={id === theme} onChange={() => onTheme(id)} />
                    <ThemePreview theme={id} />
                    <span className="block px-2 py-1.5 font-medium">{THEMES[id].name}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
        <section className="flex items-center justify-between gap-4 rounded-xl border-2 border-line px-3 py-2">
          <div><h3 className="font-semibold">Open on your phone</h3><p className="text-xs text-muted">Scan a code to use the app there</p></div>
          <Button className="border border-line" onClick={() => setPhone(true)}>Show QR code</Button>
        </section>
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
    {phone && <PhoneDialog onClose={() => setPhone(false)} />}
    </>
  );
}
