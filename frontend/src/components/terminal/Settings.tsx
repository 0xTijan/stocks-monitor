"use client";

import { Language, LANGUAGES, t, Text } from "@/lib/language";
import { ReactNode, useState } from "react";
import { SYSTEM_THEMES, Theme, THEME_NAMES, ThemeChoice, ThemeName, THEMES } from "@/lib/theme";
import { MetalUnit } from "@/lib/metals";
import { BrokerFees } from "@/types/types";
import { parseNumber } from "@/lib/portfolio";
import { typed } from "@/lib/format";
import { AiStatus } from "@/lib/api";
import { Known } from "@/lib/suggest";
import { GoodValueSetting } from "@/components/company/CompanyNews";
import AiTest from "./AiTest";
import { Focus, FOCUSES } from "./FocusSwitch";
import PhoneDialog from "./PhoneDialog";
import { Button, Dialog, Icon, inputClass } from "./ui";
import { PAGES } from "@/components/docs/pages";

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
const LAYOUTS: { value: PageLayout; name: Text; about: Text }[] = [
  { value: "market", name: "Market", about: "All companies on one line, and the chart as a sentence" },
  { value: "classic", name: "Classic", about: "The chart first, with a toolbar and drawing tools" },
];

/** A little chart in the colors of a theme */
function ThemePreview({ theme }: { theme: ThemeName }) {
  const c: Theme = THEMES[theme];
  const candles = [[22, 12, 1], [17, 10, 1], [19, 9, 0], [12, 12, 1], [15, 11, 0], [8, 13, 1]];
  return (
    <svg viewBox="0 0 100 48" aria-hidden className="block w-full" style={{ backgroundColor: c.page, backgroundImage: c.pattern }}>
      <path d="M22 48V12a5 5 0 0 1 5-5h73v41z" fill={c.panel} />
      <path d="M5 15h11M5 23h11M5 31h11" stroke={c.muted} strokeWidth={2} strokeLinecap="round" />
      <circle cx={8} cy={5} r={2.2} fill={c.accent} />
      {candles.map(([y, h, up], i) => (
        <rect key={i} x={33 + i * 10} y={y + 6} width={5} height={h} strokeWidth={1.4}
          fill={up ? c.panel : c.chart.down} stroke={up ? c.chart.up : c.chart.down} />
      ))}
      <path d="M31 40c14 0 18-9 30-10s18-3 30-9" fill="none" stroke={c.series[0]} strokeWidth={1.8} strokeLinecap="round" />
    </svg>
  );
}

const choice = "has-checked:border-accent has-checked:bg-selected has-focus-visible:outline-2 cursor-pointer rounded-xl border-2 border-line outline-accent hover:border-muted";

const FEES: { key: keyof BrokerFees; name: Text; unit: string }[] = [
  { key: "percent", name: "Of each trade", unit: "%" }, { key: "minimum", name: "At least, per trade", unit: "€" }, { key: "monthly", name: "Every month", unit: "€" },
];

/** Saved as soon as a field is left with a number in it */
function FeesForm({ fees, onFees }: { fees: BrokerFees | null; onFees: (fees: BrokerFees) => void }) {
  const [texts, setTexts] = useState(() => Object.fromEntries(FEES.map(({ key }) => [key, typed(fees?.[key])])) as Record<keyof BrokerFees, string>);
  const wrong = (key: keyof BrokerFees) => texts[key].trim() !== "" && parseNumber(texts[key]) === null;
  const save = () => {
    if (FEES.some(({ key }) => wrong(key)) || FEES.every(({ key }) => !texts[key].trim())) return;
    const next = Object.fromEntries(FEES.map(({ key }) => [key, parseNumber(texts[key]) ?? 0])) as unknown as BrokerFees;
    if (FEES.some(({ key }) => next[key] !== fees?.[key])) onFees(next);
  };
  return (
    <fieldset>
      <legend className="mb-1 font-semibold">{t("Broker fees")}</legend>
      <p className="mb-2 text-xs text-muted">{t("For strategy tests. They are in the price list of your broker.")}</p>
      <div className="grid grid-cols-3 items-end gap-3">
        {FEES.map(({ key, name, unit }) => (
          <label key={key} className="block">
            <span className="mb-1 block text-xs">{t(name)}</span>
            <span className="relative block">
              <input className={`${inputClass} pr-7 tabular-nums`} inputMode="decimal" value={texts[key]} placeholder="0" aria-invalid={wrong(key)}
                onChange={(e) => setTexts({ ...texts, [key]: e.target.value })} onBlur={save} onKeyDown={(e) => { if (e.key === "Enter") save(); }} />
              <span aria-hidden className="pointer-events-none absolute right-2.5 top-2 text-muted">{unit}</span>
            </span>
          </label>
        ))}
      </div>
      {FEES.some(({ key }) => wrong(key)) && <p role="alert" className="mt-2 text-down">{t("The fees are not a number.")}</p>}
    </fieldset>
  );
}

export default function Settings({ focus, onFocus, goodValue, onGoodValue, ai, summary, onSummary, recap, onRecap, known, layout, glass, marks, newsMarks, onNewsMarks, theme, language, metalUnit, onMetalUnit, fees, onFees, isPhone, onLanguage, onLayout, onGlass, onMarks, onTheme, onResetSizes, onClose }: {
  focus: Focus;
  /** Null when .env decides */ onFocus: ((f: Focus) => void) | null;
  goodValue: number;
  onGoodValue: (limit: number) => void;
  /** Null when no model is set */
  ai: AiStatus | null;
  /** Written by the AI, once a day */
  summary: boolean;
  onSummary: (on: boolean) => void;
  recap: boolean;
  onRecap: (on: boolean) => void;
  known: Known;
  layout: PageLayout;
  glass: boolean;
  marks: boolean;
  newsMarks: boolean;
  onNewsMarks: (on: boolean) => void;
  theme: ThemeChoice;
  language: Language;
  metalUnit: MetalUnit;
  onMetalUnit: (unit: MetalUnit) => void;
  /** Null until they are entered */
  fees: BrokerFees | null;
  onFees: (fees: BrokerFees) => void;
  /** A phone has a layout of its own */
  isPhone: boolean;
  onLanguage: (l: Language) => void;
  onGlass: (on: boolean) => void;
  onMarks: (on: boolean) => void;
  onLayout: (l: PageLayout) => void;
  onTheme: (t: ThemeChoice) => void;
  /** Missing when every part has its normal size */
  onResetSizes?: () => void;
  onClose: () => void;
}) {
  const [phone, setPhone] = useState(false);
  const [test, setTest] = useState(false);
  return (
    <>
    <Dialog title={t("Settings")} onClose={onClose} size="max-w-2xl">
      <div className="flex flex-col gap-6 overflow-y-auto p-4 text-sm">
        <fieldset>
          <legend className="mb-2 font-semibold">{t("Language")}</legend>
          <div className="grid grid-cols-2 gap-3">
            {LANGUAGES.map((l) => (
              <label key={l.value} lang={l.value} className={`${choice} px-3 py-2 text-center font-medium`}>
                <input type="radio" name="language" className="sr-only" checked={l.value === language} onChange={() => onLanguage(l.value)} />
                {l.name}
              </label>
            ))}
          </div>
        </fieldset>
        {(onFocus || focus === "fundamentals") && <fieldset>
          <legend className="mb-2 font-semibold">{onFocus ? t("Focus") : t("Fundamentals")}</legend>
          {onFocus && <><div className="grid grid-cols-2 gap-3">
            {FOCUSES.map((f) => (
              <label key={f.value} className={`${choice} px-3 py-2`}>
                <input type="radio" name="focus" className="sr-only" checked={f.value === focus} onChange={() => onFocus(f.value)} />
                <span className="flex items-center gap-1.5 font-semibold"><Icon name={f.icon} size={16} />{t(f.name)}</span>
                <span className="block text-xs text-muted">{t(f.about)}</span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">{t("Only the view changes. Your charts, drawings and scripts stay.")}</p></>}
          {focus === "fundamentals" && <GoodValueSetting limit={goodValue} onLimit={onGoodValue} />}
        </fieldset>}
        <fieldset>
          <legend className="mb-2 font-semibold">{t("Page layout")}</legend>
          <div className="grid grid-cols-2 gap-3">
            {LAYOUTS.map((l) => (
              <label key={l.value} className={`${choice} p-2.5`}>
                <input type="radio" name="layout" className="sr-only" checked={l.value === layout} onChange={() => onLayout(l.value)} />
                <svg viewBox="0 0 120 75" fill="none" strokeWidth={1.2} strokeLinecap="round" aria-hidden className="w-full rounded-md border border-line bg-panel">{PREVIEWS[l.value]}</svg>
                <span className="mt-2 block font-semibold">{t(l.name)}</span>
                <span className="block text-xs text-muted">{t(l.about)}</span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">{isPhone ? t("Only for phones. Your computer keeps its own layout.") : t("Only for this screen size. Phones have their own layout.")}</p>
          <label className={`mt-3 flex items-center justify-between gap-4 rounded-xl border-2 border-line px-3 py-2 ${layout === "market" ? "cursor-pointer hover:border-muted" : "opacity-50"}`}>
            <span><span className="block font-semibold">{t("Glass bubbles")}</span><span className="block text-xs text-muted">{layout === "market" ? t("See-through, rounder and shinier. Works with every theme.") : t("Only for the Market layout")}</span></span>
            <input type="checkbox" role="switch" className="switch" checked={glass} disabled={layout !== "market"} onChange={(e) => onGlass(e.target.checked)} />
          </label>
          <label className="mt-3 flex cursor-pointer items-center justify-between gap-4 rounded-xl border-2 border-line px-3 py-2 hover:border-muted">
            <span><span className="block font-semibold">{t("My trades on the chart")}</span><span className="block text-xs text-muted">{t("Purchases, sales, dividends and your average price, from the portfolio")}</span></span>
            <input type="checkbox" role="switch" className="switch" checked={marks} onChange={(e) => onMarks(e.target.checked)} />
          </label>
          <label className="mt-3 flex cursor-pointer items-center justify-between gap-4 rounded-xl border-2 border-line px-3 py-2 hover:border-muted">
            <span><span className="block font-semibold">{t("News on the chart")}</span><span className="block text-xs text-muted">{t("Marks with N below the price of a company. A click opens the news of those days.")}</span></span>
            <input type="checkbox" role="switch" className="switch" checked={newsMarks} onChange={(e) => onNewsMarks(e.target.checked)} />
          </label>
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs text-muted">{t("Drag the lines between the parts of the page to resize them.")}</p>
            <Button className="border border-line" disabled={!onResetSizes} onClick={onResetSizes}>{t("Reset sizes")}</Button>
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 font-semibold">{t("Weight of gold and silver")}</legend>
          <div className="grid grid-cols-2 gap-3">
            {([["oz", "Troy ounce", "31.1 grams, as on world markets"], ["g", "Gram", "As for small bars"]] as const).map(([value, name, about]) => (
              <label key={value} className={`${choice} px-3 py-2`}>
                <input type="radio" name="metal-unit" className="sr-only" checked={value === metalUnit} onChange={() => onMetalUnit(value)} />
                <span className="block font-medium">{t(name)}</span><span className="block text-xs text-muted">{t(about)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <FeesForm fees={fees} onFees={onFees} />
        <fieldset>
          <legend className="mb-2 font-semibold">{t("Theme")}</legend>
          <label className={`${choice} block px-3 py-2`}>
            <input type="radio" name="theme" className="sr-only" checked={theme === "system"} onChange={() => onTheme("system")} />
            {t("Same as my computer")} <span className="text-muted">({t("{light} or {dark}", { light: t(THEMES[SYSTEM_THEMES.light].name), dark: t(THEMES[SYSTEM_THEMES.dark].name) })})</span>
          </label>
          {[false, true].map((dark) => (
            <div key={String(dark)} role="group" aria-label={dark ? t("Dark") : t("Light")} className="mt-3">
              <p className="mb-1.5 text-xs text-muted">{dark ? t("Dark") : t("Light")}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {THEME_NAMES.filter((id) => THEMES[id].dark === dark).map((id) => (
                  <label key={id} className={`${choice} overflow-hidden`}>
                    <input type="radio" name="theme" className="sr-only" checked={id === theme} onChange={() => onTheme(id)} />
                    <ThemePreview theme={id} />
                    <span className="block px-2 py-1.5 font-medium">{t(THEMES[id].name)}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
        <section className="flex items-center justify-between gap-4 rounded-xl border-2 border-line px-3 py-2">
          <div><h3 className="font-semibold">{t("Open on your phone")}</h3><p className="text-xs text-muted">{t("Scan a code to use the app there")}</p></div>
          <Button className="border border-line" onClick={() => setPhone(true)}>{t("Show QR code")}</Button>
        </section>
        {ai && (
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border-2 border-line px-3 py-2 hover:border-muted">
            <span><span className="block font-semibold">{t("The market in short")}</span><span className="block text-xs text-muted">{t("After each trading day, the AI writes a few sentences about the whole market")}</span></span>
            <input type="checkbox" role="switch" className="switch" checked={recap} onChange={(e) => onRecap(e.target.checked)} />
          </label>
        )}
        {ai && (
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border-2 border-line px-3 py-2 hover:border-muted">
            <span><span className="block font-semibold">{t("The day in short")}</span><span className="block text-xs text-muted">{t("After each trading day, the AI writes a few sentences about your portfolio")}</span></span>
            <input type="checkbox" role="switch" className="switch" checked={summary} onChange={(e) => onSummary(e.target.checked)} />
          </label>
        )}
        {ai && (
          <section className="flex items-center justify-between gap-4 rounded-xl border-2 border-line px-3 py-2">
            <div className="min-w-0"><h3 className="font-semibold">{t("AI model")}</h3><p className="text-xs text-muted">{t("{model}. See which of your models is the best one here.", { model: ai.model ?? "" })}</p></div>
            <Button className="border border-line" onClick={() => setTest(true)}>{t("Compare models")}</Button>
          </section>
        )}
        <section>
          <h3 className="mb-2 font-semibold">{t("Documentation")}</h3>
          <ul className="space-y-1">
            {Object.values(PAGES).map(({ path, name, about }) => (
              <li key={path}>
                <a href={path} target="_blank" className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-raised">
                  <Icon name="book" /><span><span className="block font-medium">{t(name)}</span><span className="block text-xs text-muted">{t(about)}</span></span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Dialog>
    {test && ai && <AiTest ai={ai} known={known} onClose={() => setTest(false)} />}
    {phone && <PhoneDialog onClose={() => setPhone(false)} />}
    </>
  );
}
