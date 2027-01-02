"use client";

import { t } from "@/lib/language";
import { ButtonHTMLAttributes, CSSProperties, ReactNode, useEffect, useRef, useState } from "react";

const PATHS = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14m5 12 4.5 4.5",
  minus: "M5 12h14",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6 6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  copy: "M9 8h11v12H9zM15 8V4H4v12h5",
  save: "M7 4h10v16l-5-4-5 4z",
  down: "M7 10l5 5 5-5",
  up: "M7 14l5-5 5 5",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 3v1.5M12 19.5v1.5M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M18.4 5.6l-1.1 1.1M6.7 17.3l-1.1 1.1",
  moon: "M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5",
  star: "M12 4l2.4 5.2 5.6.7-4.1 3.9 1.1 5.6-5-2.8-5 2.8 1.1-5.6L4 9.9l5.6-.7z",
  eye: "M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6m9-2.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5",
  eyeOff: "M4 4l16 16M6.5 7.5C4.3 9.2 3 12 3 12s3.5 6 9 6c1.6 0 3-.5 4.2-1.2M10.5 6.2A8 8 0 0 1 12 6c5.5 0 9 6 9 6a16 16 0 0 1-2 2.6",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4",
  trash: "M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7",
  refresh: "M19 12a7 7 0 1 1-2-4.9M19 4v4h-4",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  expand: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7",
  shrink: "M20 10h-6V4M14 10l7-7M4 14h6v6M10 14l-7 7",
  left: "M14.5 6l-6 6 6 6",
  chart: "M4 19h16M6 15l4-5 3.5 3L19 6",
  sort: "M4 7h16M4 12h10M4 17h5",
  book: "M5 5.5A1.5 1.5 0 0 1 6.5 4H19v13H6.5A1.5 1.5 0 0 0 5 18.5zM5 18.5A1.5 1.5 0 0 0 6.5 20H19v-3",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M10.5 3h3l.5 2.6 1.9 1.1 2.5-.9 1.5 2.6-2 1.7v2.2l2 1.7-1.5 2.6-2.5-.9-1.9 1.1-.5 2.6h-3l-.5-2.6-1.9-1.1-2.5.9L3.6 14l2-1.7v-2.2l-2-1.7 1.5-2.6 2.5.9L9.5 5.6z",
  news: "M4 5h13v14H5.5A1.5 1.5 0 0 1 4 17.5zM17 9h3v8.5a1.5 1.5 0 0 1-3 0M7 8.5h7M7 12h7M7 15.5h4",
  bell: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4",
  ledger: "M5 20V11M10 20V6M15 20v-7M20 20V9M3 20h18",
  info: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 11v5M12 8v.1",
  portfolio: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  market: "M3 19h18M6 13a2 2 0 1 0 0-.1M12 7a2 2 0 1 0 0-.1M18 12a2 2 0 1 0 0-.1",
  chat: "M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-7l-5 4v-4H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5M8 9h8M8 12.3h5",
  history: "M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4 4.5V9h4.5M12 8v4.3l3 1.8",
  stop: "M7 7h10v10H7z",
  list: "M4 6h16M4 12h16M4 18h16",
  code: "M9 7l-5 5 5 5M15 7l5 5-5 5",
  table: "M4 5h16v14H4zM4 10h16M10 10v9",
  layout: "M4 5h16v14H4zM14 5v14M4 13h10",
  indicator: "M3 14c3 0 3-8 6-8s3 12 6 12 3-6 6-6",
  compare: "M4 16l5-6 4 3 7-8M4 20h16M17 5h3v3",
  pencil: "M5 19l1-4L16 5l3 3L9 18zM14 7l3 3",
  play: "M8 5.5v13l10.5-6.5z",
  cursor: "M6 4l12 8-5.5 1.3L10 19z",
  trend: "M6.5 17.5l11-11M5 19a1.5 1.5 0 1 0 0-.1M19 5a1.5 1.5 0 1 0 0 .1",
  ray: "M6 17L20 5M4.5 18.5a1.5 1.5 0 1 0 0-.1M12.5 11.5a1.5 1.5 0 1 0 0-.1",
  hline: "M3 12h18M12 10.5v3",
  vline: "M12 3v18M10.5 12h3",
  rect: "M5 7h14v10H5z",
  fib: "M4 5h16M4 10h16M4 14h16M4 19h16",
  text: "M6 6h12M12 6v13",
  measure: "M4 16L16 4l4 4L8 20zM8 12l2 2M11 9l2 2M14 6l2 2",
  candles: "M8 4v3M8 15v4M6 7h4v8H6zM16 5v4M16 16v4M14 9h4v7h-4z",
  bars: "M8 5v14M5 9h3M8 15h3M17 4v14M14 14h3M17 8h3",
  line: "M4 17l5-7 4 4 7-9",
  area: "M4 15l5-6 4 3 7-7v14H4z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, filled = false }: { name: IconName; size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor"
      strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      <path d={PATHS[name]} />
    </svg>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean };

/** Flat toolbar button */
export function Button({ active, className = "", ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-sm transition-colors disabled:opacity-40
        ${active ? "bg-accent text-page" : "hover:bg-ink/8"} ${className}`}
      {...rest}
    />
  );
}

export function IconButton({ icon, label, filled, size, ...rest }: ButtonProps & { icon: IconName; label: string; filled?: boolean; size?: number }) {
  return (
    <Button aria-label={label} title={label} {...rest}>
      <Icon name={icon} filled={filled} size={size} />
    </Button>
  );
}

export function PrimaryButton({ className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest}
      className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-page transition-opacity hover:opacity-90 disabled:opacity-40 ${className}`} />
  );
}

export const inputClass =
  "h-9 w-full rounded-lg border border-line bg-panel px-2.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none";

/** `tall` always has the same height, and fills the screen of a phone */
export function Dialog({ title, heading, onClose, children, size = "max-w-md", tall }: { title: string; /** Shown instead of the title */ heading?: ReactNode; onClose: () => void; children: ReactNode; size?: string; tall?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // the browser would focus the close button
    dialog.querySelector<HTMLElement>("input")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => e.target === ref.current && onClose()}
      className={`m-auto rounded-2xl border border-line bg-panel p-0 text-ink shadow-2xl backdrop:bg-page/75 ${size} ${tall ? "tall mt-[4dvh] w-[calc(100%-1.5rem)] max-md:m-0 max-md:max-h-none max-md:w-screen max-md:max-w-none" : "mt-[8dvh] w-[calc(100%-1.5rem)]"}`}
    >
      {/* relative: hidden radio buttons scroll with their part, instead of giving the whole window a second scrollbar */}
      <div className={`flex flex-col *:relative ${tall ? "h-[90dvh] max-md:h-dvh" : "max-h-[80dvh]"}`}>
        <div className="flex items-center justify-between border-b border-line py-1.5 pl-4 pr-2">
          {heading ?? <h2 className="font-display text-lg font-semibold">{title}</h2>}
          <IconButton icon="close" label={t("Close")} onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Puts the browser in full screen where it can (not on an iPhone). To be called before FullScreen is shown: what opens last lies on top. */
export const enterFullScreen = async () => {
  try { await document.documentElement.requestFullscreen?.(); } catch { /* then it only fills the window */ }
};

/** One part of the page over everything else. Leaving the full screen of the browser closes it too, and the other way round. */
export function FullScreen({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const leave = useRef(onClose);
  useEffect(() => { leave.current = onClose; });
  useEffect(() => {
    const dialog = ref.current!;
    const changed = () => { if (!document.fullscreenElement) leave.current(); };
    dialog.showModal();
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      dialog.close();
      // later, because React can run this twice while the dialog stays
      setTimeout(() => { if (!dialog.isConnected && document.fullscreenElement) document.exitFullscreen().catch(() => {}); });
    };
  }, []);
  return (
    <dialog ref={ref} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="full m-0 h-dvh max-h-none w-screen max-w-none bg-panel p-0 text-ink *:h-full">{children}</dialog>
  );
}

const PlainTrigger = (props: ButtonProps) => <button {...props} className="group block max-w-full text-left font-semibold" />;

/** Button that opens a small menu below it */
export function Menu({ label, button, children, align = "left", plain }: {
  label: string; button: ReactNode; align?: "left" | "right"; plain?: boolean; children: (close: () => void) => ReactNode;
}) {
  const [at, setAt] = useState<CSSProperties | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setAt(null);

  useEffect(() => {
    if (!at) return;
    const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setAt(null); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") setAt(null); };
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("resize", close);
    };
  }, [at]);

  // plain: part of a sentence instead of a toolbar button
  const Trigger = plain ? PlainTrigger : Button;
  return (
    <div ref={ref} className="min-w-0">
      <Trigger type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={at !== null} onClick={(e) => {
        if (at) return close();
        const box = e.currentTarget.getBoundingClientRect();
        // fixed, so that a scrolling toolbar does not cut it off
        const below = window.innerHeight - box.bottom;
        const vertical = below > 320 || below > box.top
          ? { top: box.bottom + 4, maxHeight: below - 12 }
          : { bottom: window.innerHeight - box.top + 4, maxHeight: box.top - 12 };
        setAt(align === "right"
          ? { ...vertical, right: Math.max(8, window.innerWidth - box.right) }
          : { ...vertical, left: Math.max(8, Math.min(box.left, window.innerWidth - 270)) });
      }}>
        {button}
      </Trigger>
      {at && (
        <div role="menu" style={at} className="fixed z-50 min-w-48 font-sans text-sm font-normal text-ink max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-line bg-panel py-1.5 shadow-xl shadow-black/15">
          {children(close)}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ active, children, ...rest }: ButtonProps) {
  return (
    <button type="button" role="menuitem" {...rest}
      className={`flex min-h-9 w-full items-center gap-2 px-3 text-left text-sm hover:bg-raised disabled:opacity-40 disabled:hover:bg-transparent ${active ? "font-semibold text-accent" : ""}`}>
      {children}
    </button>
  );
}
