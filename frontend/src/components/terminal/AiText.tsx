import { Fragment, ReactNode } from "react";
import { formatDate } from "@/lib/format";
import { getLanguage } from "@/lib/language";
import { highlight } from "./highlight";

// The few signs of Markdown that models use. Everything stays text, so an answer can't put anything else on the page.

/** Dates and numbers as on the rest of the page. The model copies them as it got them: 2026-07-16, 27.09% and 258 EUR. */
export function local(text: string): string {
  const dated = text.replace(/\b\d{4}-\d\d-\d\d\b/g, (d) => (Number.isNaN(Date.parse(d)) ? d : formatDate(d)));
  return getLanguage() !== "sl" ? dated
    : dated.replace(/(?<![\d.,])(\d+)\.(\d{1,2})(?!\d|[.,]\s?\d)/g, "$1,$2").replace(/(\d)%/g, "$1\u00a0%").replace(/(\d) ?EUR\b/g, "$1\u00a0€");
}

function inline(text: string): ReactNode[] {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|(?<![\w*])\*[^*\s][^*\n]*\*(?![\w*]))/).map((part, i) =>
    i % 2 === 0 ? local(part)
      : part.startsWith("`") ? <code key={i} className="rounded bg-ink/8 px-1 py-0.5 font-mono text-[0.9em] [overflow-wrap:anywhere]">{highlight(part.slice(1, -1))}</code>
        : part.startsWith("**") ? <strong key={i}>{inline(part.slice(2, -2))}</strong> : <em key={i}>{part.slice(1, -1)}</em>);
}

const ITEM = /^(\s*)(?:[-*•]|(\d+)[.)])\s+(.*)$/;

/** Text of an answer, without its blocks of code */
export default function AiText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let plain: string[] = [];
  const flush = () => {
    if (plain.length > 0) blocks.push(<p key={blocks.length}>{plain.map((line, i) => <Fragment key={i}>{i > 0 && <br />}{inline(line)}</Fragment>)}</p>);
    plain = [];
  };
  for (const line of text.split("\n")) {
    const item = line.match(ITEM);
    if (!line.trim() || /^\s*([-*_])\1{2,}\s*$/.test(line)) flush();
    else if (/^#{1,6}\s/.test(line)) { flush(); blocks.push(<p key={blocks.length} className="font-semibold">{inline(line.replace(/^#+\s*/, ""))}</p>); }
    else if (item) {
      flush();
      blocks.push(
        <div key={blocks.length} className="flex gap-2" style={{ paddingLeft: `${Math.min(3, Math.floor(item[1].length / 2))}rem` }}>
          <span className="shrink-0 text-muted">{item[2] ? `${item[2]}.` : "•"}</span><span className="min-w-0">{inline(item[3])}</span>
        </div>
      );
    } else plain.push(line.trim());
  }
  flush();
  return <div className="space-y-1.5 [overflow-wrap:anywhere]">{blocks}</div>;
}
