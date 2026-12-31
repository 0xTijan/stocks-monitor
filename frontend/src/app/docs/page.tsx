import type { Metadata } from "next";
import { readFile } from "fs/promises";
import path from "path";
import { marked } from "marked";
import Link from "next/link";
import { cookies } from "next/headers";
import { t } from "@/lib/language";
import Brand from "@/components/terminal/Brand";

export const metadata: Metadata = { title: "Documentation – Stocks Monitor" };

const slug = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s/g, "-");

/** Our own Markdown files, shown as one page */
async function load(id: string, file: string) {
  const text = await readFile(path.join(process.cwd(), "..", file), "utf8");
  const headings = [...text.matchAll(/^## (.+)$/gm)].map(([, title]) => title).filter((title) => title !== "Menu");
  // the page has its own menu
  const html = await marked.parse(text.replace(/^## Menu\n[\s\S]*?(?=\n---\n)/m, ""));
  return {
    id,
    title: text.match(/^# (.+)$/m)?.[1] ?? "",
    headings,
    html: html.replace(/<h([2-4])>(.*?)<\/h\1>/g, (_, level, inner) => `<h${level} id="${slug(inner.replace(/<[^>]+>|&\w+;/g, ""))}">${inner}</h${level}>`),
  };
}

export default async function Docs() {
  const language = (await cookies()).get("language")?.value === "sl" ? "sl" : "en";
  const parts = await Promise.all(language === "sl"
    ? [load("guide", "docs/guide.sl.md"), load("script", "docs/script.sl.md")]
    : [load("guide", "docs/guide.md"), load("script", "parser/docs.md")]);
  return (
    <main className="min-h-dvh bg-page">
      <div className="mx-auto flex max-w-6xl flex-col md:flex-row">
        <nav aria-label={t("Contents", undefined, language)} className="shrink-0 p-5 text-sm md:sticky md:top-0 md:h-dvh md:w-64 md:overflow-y-auto">
          <Brand className="mb-4" />
          <Link href="/" className="font-semibold text-accent underline">{t("Back to the charts", undefined, language)}</Link>
          {parts.map((p) => (
            <div key={p.title} className="mt-5">
              <a href={`#${p.id}`} className="font-display text-base font-semibold hover:underline">{p.title}</a>
              <ul className="mt-1 max-md:hidden">
                {p.headings.map((h) => <li key={h}><a href={`#${slug(h)}`} className="block py-1 text-muted hover:text-ink">{h}</a></li>)}
              </ul>
            </div>
          ))}
        </nav>
        <article className="docs min-w-0 flex-1 bg-panel px-5 py-8 md:my-5 md:rounded-3xl md:px-10">
          {parts.map((p) => <section key={p.id} id={p.id} dangerouslySetInnerHTML={{ __html: p.html }} />)}
        </article>
      </div>
    </main>
  );
}
