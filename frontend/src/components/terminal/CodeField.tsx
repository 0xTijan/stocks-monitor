"use client";

import { KeyboardEvent, PointerEvent, ReactNode, RefObject, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { check, ScriptCheck, ScriptMistake } from "@/lib/evaluator";
import { t } from "@/lib/language";
import { explain, Known, suggest, Suggestion, Suggestions } from "@/lib/suggest";
import { highlight } from "./highlight";
import SymbolCard, { symbolLink } from "./SymbolCard";
import { Icon } from "./ui";

/** The text field and the layers under it need exactly the same letters */
const TEXT = "col-start-1 row-start-1 m-0 min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] p-3 font-mono text-base leading-relaxed md:text-sm";

/** Checks a script shortly after the typing stops. Null while that is still to come. */
export function useCheck(script: string, known: Known, wrap: (script: string) => string = (s) => s, /** What `wrap` puts in front */ before = ""): ScriptCheck | null {
  const [found, setFound] = useState<{ value: string; known: Known; result: ScriptCheck } | null>(null);
  useEffect(() => {
    if (!script.trim()) return;
    let active = true;
    const timer = setTimeout(() => {
      check(wrap(script), known.instruments.map((i) => i.symbol), script, before).then((result) => active && setFound({ value: script, known, result }), () => {});
    }, 400);
    return () => { active = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script, known]);
  return found?.value === script && found.known === known ? found.result : null;
}

/** How long the mouse rests on a symbol before its card comes, and how long there is to move from one to the other */
const CARD_AFTER = 350;
const CARD_STAYS = 250;

/** The card of the symbol under the mouse. The text field lies over the colored letters, so the place of the mouse is compared with theirs. */
function useSymbolCard(known: Known) {
  const colors = useRef<HTMLPreElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** What the mouse is on, or on its way to */
  const over = useRef<Element | null>(null);
  const [card, setCard] = useState<{ symbol: string; place: DOMRect } | null>(null);
  const wait = (then: () => void, ms: number) => { clearTimeout(timer.current); timer.current = setTimeout(then, ms); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const close = () => { clearTimeout(timer.current); over.current = null; setCard(null); };
  const leave = () => { over.current = null; wait(() => setCard(null), CARD_STAYS); };
  const move = (e: PointerEvent) => {
    // a finger writes, and a pressed button selects
    if (e.pointerType !== "mouse" || e.buttons > 0) return;
    const isOn = (r: DOMRect) => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    const found = [...(colors.current?.querySelectorAll<HTMLElement>("[data-symbol]") ?? [])].find((s) => [...s.getClientRects()].some(isOn)) ?? null;
    if (found === over.current) return;
    if (!found) { leave(); return; }
    over.current = found;
    wait(() => { if (found.isConnected) setCard({ symbol: found.dataset.symbol!, place: found.getBoundingClientRect() }); }, CARD_AFTER);
  };
  const shown = card && known.instruments.find((i) => i.symbol === card.symbol);
  return {
    colors, move, leave, close,
    card: shown && <SymbolCard key={shown.symbol} instrument={shown} place={card.place} onEnter={() => clearTimeout(timer.current)} onLeave={leave} onOpen={close} />,
  };
}

/** A text field for scripts, with colors, suggestions, marked mistakes, and a line below that explains the word at the cursor */
export default function CodeField({ value, known, checked, area, label, placeholder, className = "", onChange, onRun }: {
  value: string; known: Known; checked: ScriptCheck | null; area: RefObject<HTMLTextAreaElement | null>; label: string; placeholder?: string; className?: string;
  onChange: (value: string) => void; onRun?: () => void;
}) {
  const id = useId();
  const caret = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState<Suggestions | null>(null);
  const [active, setActive] = useState(-1);
  const hover = useSymbolCard(known);
  const symbols = useMemo(() => new Set(known.instruments.map((i) => i.symbol)), [known.instruments]);
  // what the cursor has to select after a suggestion was written
  const next = useRef<[number, number] | null>(null);
  useLayoutEffect(() => {
    if (!next.current) return;
    area.current?.setSelectionRange(...next.current);
    next.current = null;
  }, [value, area]);

  const look = (script: string, place: number, asked = false) => {
    const found = suggest(script, place, known, asked);
    setOpen(found);
    setActive(found && !found.quiet ? 0 : -1);
  };
  const pick = (s: Suggestion) => {
    const field = area.current!;
    const { from, to } = open!;
    setOpen(null);
    field.focus();
    field.setSelectionRange(from, to);
    next.current = [from + s.select[0], from + s.select[1]];
    // this way the browser can undo it
    if (!document.execCommand("insertText", false, s.put)) onChange(value.slice(0, from) + s.put + value.slice(to));
    setAt(from + s.select[1]);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && hover.card && !open) {
      e.preventDefault();
      e.stopPropagation();
      hover.close();
      return;
    }
    if (e.key === "Enter" && (e.shiftKey || e.ctrlKey || e.metaKey)) {
      if (!onRun) return;
      e.preventDefault();
      setOpen(null);
      onRun();
    } else if (e.key === " " && e.ctrlKey) {
      e.preventDefault();
      look(value, area.current!.selectionStart, true);
    } else if (!open || e.nativeEvent.isComposing) return;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const count = open.list.length;
      setActive(e.key === "ArrowDown" ? (active + 1) % count : (active <= 0 ? count : active) - 1);
    } else if ((e.key === "Enter" || e.key === "Tab") && active >= 0) {
      e.preventDefault();
      pick(open.list[active]);
    } else if (e.key === "Escape") {
      // only the list closes, not a window around it
      e.preventDefault();
      e.stopPropagation();
      setOpen(null);
    }
  };

  // While a word is being typed, it is not wrong yet
  const marks = useMemo(() => {
    if (!checked || open) return [];
    return (checked.error ? [checked.error] : checked.notes).filter((m) => m.start !== undefined && m.end !== undefined && m.start < m.end && m.end <= value.length);
  }, [checked, open, value.length]);
  const layer: ReactNode[] = [];
  let done = 0;
  const cuts = [...new Set([at, ...marks.flatMap((m) => [m.start!, m.end!]), value.length])].filter((x) => x <= value.length).sort((a, b) => a - b);
  for (const cut of cuts) {
    const marked = marks.some((m) => m.start! <= done && cut <= m.end!);
    const part = value.slice(done, cut);
    if (part) layer.push(marked ? <span key={done} data-mark className={`underline decoration-wavy underline-offset-4 ${checked!.error ? "decoration-down" : "decoration-muted"}`}>{part}</span> : part);
    if (cut === at) layer.push(<span key="caret" ref={caret} />);
    done = cut;
  }

  const message = marks[0] ?? (open ? null : checked?.error);
  const meaning = message ? null : explain(value, at, known);
  const show = (m: ScriptMistake) => {
    if (m.start === undefined) return;
    area.current?.focus();
    area.current?.setSelectionRange(m.start, m.end!);
  };
  return (
    <div className={`flex min-h-0 min-w-0 flex-col ${className}`}>
      {/* The colors lie under a see-through text field. All layers are as high as the text, and the box around them scrolls. */}
      <div className="grid min-h-0 flex-1 overflow-y-auto" onScroll={() => { hover.close(); if (open) setOpen(null); }} onClick={(e) => { if (e.target === e.currentTarget) area.current?.focus(); }}>
        <pre ref={hover.colors} aria-hidden className={`${TEXT} pointer-events-none`}>{highlight(value, (text) => symbols.has(text))}{"\n"}</pre>
        <pre aria-hidden className={`${TEXT} pointer-events-none text-transparent`}>{layer}{"\n"}</pre>
        <textarea
          ref={area}
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label={label}
          aria-autocomplete="list"
          aria-controls={open ? `${id}list` : undefined}
          aria-activedescendant={open && active >= 0 ? `${id}${active}` : undefined}
          aria-describedby={`${id}line`}
          placeholder={placeholder}
          onPointerMove={hover.move}
          onPointerLeave={hover.leave}
          onPointerDown={hover.close}
          onChange={(e) => {
            hover.close();
            const place = e.target.selectionStart;
            const typed = (e.nativeEvent as InputEvent).inputType ?? "";
            onChange(e.target.value);
            setAt(place);
            if (next.current || !/^(insertText|insertCompositionText|deleteContentBackward)$/.test(typed)) setOpen(null);
            else look(e.target.value, place);
          }}
          onSelect={(e) => {
            const { selectionStart, selectionEnd } = e.currentTarget;
            setAt(selectionStart);
            if (open && (selectionStart !== open.to || selectionStart !== selectionEnd)) setOpen(null);
          }}
          onBlur={() => setOpen(null)}
          onKeyDown={onKeyDown}
          className={`${TEXT} resize-none overflow-hidden bg-transparent text-transparent caret-ink placeholder:text-muted focus:outline-none`}
        />
      </div>
      <div id={`${id}line`} className="flex min-h-8 shrink-0 items-center border-t border-line px-3 py-1 text-xs text-muted">
        {message ? (
          <button type="button" role="status" onClick={() => show(message)} className={`text-left hover:underline ${checked!.error ? "text-down" : ""}`}>{message.message}</button>
        ) : meaning ? (
          <p className="truncate">
            <code className="font-mono text-accent">{meaning.code}</code> {meaning.word ? t(meaning.word.about) : meaning.text}
            {symbols.has(meaning.code) && <> · <a href={symbolLink(meaning.code)} target="_blank" className="text-accent underline">{t("Open in a new tab")}</a></>}
          </p>
        ) : checked && !open && value.trim() ? <p className="flex items-center gap-1"><Icon name="check" size={14} />{t("No mistakes found")}</p> : <p className="truncate max-md:hidden">{t("Ctrl + Space shows what you can write")}</p>}
      </div>
      {!open && hover.card}
      {open && <List id={id} list={open.list} active={active} caret={caret} onPick={pick} />}
    </div>
  );
}

function List({ id, list, active, caret, onPick }: { id: string; list: Suggestion[]; active: number; caret: RefObject<HTMLSpanElement | null>; onPick: (s: Suggestion) => void }) {
  const ref = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const box = ref.current!;
    const place = caret.current!.getBoundingClientRect();
    // the keyboard of a phone covers a part of the page
    const bottom = (window.visualViewport?.offsetTop ?? 0) + (window.visualViewport?.height ?? window.innerHeight);
    // over everything else, also in a window
    if (!box.matches(":popover-open")) box.showPopover?.();
    const below = bottom - place.bottom - 12;
    const up = below < 200 && place.top > below;
    box.style.maxHeight = `${Math.min(260, up ? place.top - 12 : below)}px`;
    box.style.left = `${Math.max(8, Math.min(place.left, window.innerWidth - box.offsetWidth - 8))}px`;
    box.style.top = `${up ? place.top - box.offsetHeight - 4 : place.bottom + 4}px`;
  }, [list, caret]);
  useEffect(() => { ref.current?.children[active]?.scrollIntoView({ block: "nearest" }); }, [active]);
  return (
    <ul ref={ref} id={`${id}list`} popover="manual" role="listbox" aria-label={t("Suggestions")}
      className="fixed m-0 w-max min-w-56 max-w-[min(34rem,calc(100vw-1rem))] overflow-y-auto rounded-lg border border-line bg-panel p-1 text-sm text-ink shadow-xl shadow-black/15">
      {list.map((s, i) => (
        <li key={s.label} id={`${id}${i}`} role="option" aria-selected={i === active} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(s)}
          className={`flex cursor-pointer items-baseline gap-3 rounded px-2 py-1 hover:bg-ink/8 max-md:py-2 ${i === active ? "bg-ink/12" : ""}`}>
          <code className="max-w-[60%] shrink-0 truncate font-mono text-[0.8rem]">{s.label}</code>
          <span className="truncate text-xs text-muted">{s.word ? t(s.word.about) : s.text}</span>
        </li>
      ))}
    </ul>
  );
}
