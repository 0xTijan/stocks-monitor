"use client";

import Link from "next/link";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Language, t, Text } from "@/lib/language";
import type { Look } from "@/lib/look";
import { Icon, inputClass } from "@/components/terminal/ui";
import type { Heading, PageId, Passage } from "./load";

const PATHS: Record<PageId, string> = { guide: "/docs", script: "/docs/script" };
const NAMES: Record<PageId, Text> = { guide: "Guide", script: "Script language" };
// "č" is found with "c" too
const simple = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

function search(passages: Passage[], query: string) {
  const words = simple(query).split(/\s+/).filter(Boolean);
  return passages.flatMap((p) => {
    const [title, text] = [simple(p.title), simple(p.text)];
    if (!words.every((w) => title.includes(w) || text.includes(w))) return [];
    const at = Math.max(0, text.indexOf(words.find((w) => text.includes(w)) ?? "") - 30);
    const from = at === 0 ? 0 : p.text.indexOf(" ", at) + 1;
    const excerpt = `${from > 0 ? "… " : ""}${p.text.slice(from, from + 90).trim()}${p.text.length > from + 90 ? " …" : ""}`;
    return [{ ...p, excerpt, score: words.filter((w) => title.includes(w)).length }];
  }).sort((a, b) => b.score - a.score).slice(0, 12);
}

/** The two pages. Flat ones suit the header of the Classic layout. */
export function Tabs({ page, language, flat, className = "" }: { page: PageId; language: Language; flat?: boolean; className?: string }) {
  return (
    <div className={`flex gap-1 text-sm ${flat ? "" : "tabs rounded-full bg-panel p-1"} ${className}`}>
      {(["guide", "script"] as const).map((p) => (
        <Link key={p} href={PATHS[p]} aria-current={p === page ? "page" : undefined}
          className={`flex-auto whitespace-nowrap px-2 py-1.5 text-center font-medium ${flat ? `rounded px-3 ${p === page ? "bg-selected font-semibold" : "hover:bg-ink/8"}` : `rounded-full ${p === page ? "bg-accent text-[var(--solid-panel)]" : "hover:bg-raised"}`}`}>{t(NAMES[p], undefined, language)}</Link>
      ))}
    </div>
  );
}

/** The menu of the documentation, with a search through both pages */
export default function Contents({ language, page, headings, passages, look, children }: {
  look: Look; language: Language; page: PageId; headings: Heading[]; passages: Passage[]; children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false); // on a phone
  const [current, setCurrent] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const found = useMemo(() => (query.trim() ? search(passages, query) : null), [passages, query]);
  const classic = look === "classic";

  // The heading that was scrolled past last
  useEffect(() => {
    const update = () => {
      const passed = headings.filter((h) => (document.getElementById(h.id)?.getBoundingClientRect().top ?? 1e9) < 130);
      setCurrent(passed.at(-1)?.id ?? null);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [headings]);

  // Keep it in sight in the menu as well, without moving the page
  useEffect(() => {
    const [box, link] = [list.current, list.current?.querySelector<HTMLElement>('[aria-current="location"]')];
    if (!box || !link) return;
    const [b, l] = [box.getBoundingClientRect(), link.getBoundingClientRect()];
    if (l.top < b.top || l.bottom > b.bottom) box.scrollTop += l.top - b.top - b.height / 3;
  }, [current]);

  const at = headings.findIndex((h) => h.id === current);
  const section = headings.slice(0, at + 1).findLast((h) => h.level === 2)?.id;
  let parent = "";
  const shown = headings.filter((h) => {
    if (h.level === 2) parent = h.id;
    return h.level === 2 || parent === section;
  });

  return (
    <nav aria-label={t("Contents", undefined, language)} className={`sticky top-0 z-10 shrink-0 text-sm md:w-72 ${classic ? "max-md:bg-panel md:top-12 md:h-[calc(100dvh-3rem)] md:border-l md:border-line" : look === "market" ? "max-md:bg-page md:h-dvh" : ""}`}>
      <div className="surface flex flex-col max-md:border-b max-md:border-line md:h-full">
      <div className="p-3 md:p-4 md:pb-3">
        <div className={`flex items-center justify-between ${classic ? "md:hidden" : "md:block"}`}>{children}
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-9 items-center gap-1 rounded-full border border-line bg-panel px-3 font-medium md:hidden">{t("Contents", undefined, language)}<Icon name="down" size={16} /></button>
        </div>
        <div className={open ? "" : "max-md:hidden"}>
          <Tabs page={page} language={language} className={`mt-3 ${classic ? "md:hidden" : ""}`} />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQuery("")} autoComplete="off"
            aria-label={t("Search the documentation", undefined, language)} placeholder={t("Search the documentation", undefined, language)} className={`${inputClass} mt-3 ${classic ? "md:mt-0" : ""}`} />
        </div>
      </div>
      <div ref={list} className={`min-h-0 flex-1 overflow-y-auto px-3 pb-5 max-md:max-h-[60dvh] md:px-4 ${open ? "" : "max-md:hidden"}`} onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
        {found ? (
          <ul aria-label={t("Found", undefined, language)}>
            {found.map((f) => (
              <li key={`${f.page} ${f.id}`}>
                <a href={`${f.page === page ? "" : PATHS[f.page]}#${f.id}`} className="block rounded-lg px-2 py-2 hover:bg-panel">
                  <span className="block font-medium">{f.title}{f.page !== page && <span className="font-normal text-muted"> · {t(NAMES[f.page], undefined, language)}</span>}</span>
                  <span className="block break-words text-xs text-muted">{f.excerpt}</span>
                </a>
              </li>
            ))}
            {found.length === 0 && <li className="px-2 py-2 text-muted">{t("Nothing found. Try another word.", undefined, language)}</li>}
          </ul>
        ) : (
          <ul className="border-l border-line">
            {shown.map((h) => (
              <li key={h.id}>
                <a href={`#${h.id}`} aria-current={h.id === current ? "location" : undefined}
                  className={`-ml-px block border-l-2 py-1 ${h.level === 2 ? "pl-3" : "pl-6 text-xs"} ${h.id === current ? "border-accent font-semibold text-ink" : `border-transparent hover:text-ink ${h.id === section ? "font-semibold text-ink" : "text-muted"}`}`}>{h.title}</a>
              </li>
            ))}
          </ul>
        )}
      </div>
      </div>
    </nav>
  );
}
