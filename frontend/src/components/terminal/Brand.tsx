"use client";

import { useEffect, useState } from "react";
import { loadBranding } from "@/lib/api";

// asked once, however many places show it
let request: Promise<string | null> | null = null;
let known: string | null = null;

/** The name from backend/.env with a small market line as its sign. Nothing when branding is off. */
export default function Brand({ className = "", large }: { className?: string; large?: boolean }) {
  const [name, setName] = useState(known);
  useEffect(() => {
    let active = true;
    request ??= loadBranding().then((b) => (known = b.name)).catch(() => (request = null));
    request.then((n) => active && setName(n));
    return () => { active = false; };
  }, []);
  // The browser tab too. Next.js writes its own title again when it likes.
  useEffect(() => {
    if (!name) return;
    const rename = () => {
      const next = document.title.replace(/(^|– )Stocks Monitor$/, `$1${name.replaceAll("$", "$$$$")}`);
      if (next !== document.title) document.title = next;
    };
    rename();
    const observer = new MutationObserver(rename);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [name]);
  if (!name) return null;
  return (
    <span data-brand className={`flex min-w-0 items-center font-display font-bold tracking-tight text-ink ${large ? "gap-3 text-3xl" : "gap-1.5 text-base"} ${className}`}>
      <svg viewBox="0 0 24 24" aria-hidden className={`shrink-0 ${large ? "size-10" : "size-5"}`}>
        <path d="M2 20.5h20" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
        <circle cx={5} cy={14} r={3} className="fill-down" /><circle cx={12} cy={10} r={3} className="fill-accent" /><circle cx={19} cy={5} r={3} className="fill-up" />
      </svg>
      <span className="truncate">{name}</span>
    </span>
  );
}
