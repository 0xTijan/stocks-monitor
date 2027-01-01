import { readFile } from "fs/promises";
import path from "path";
import katex from "katex";
import { marked, Token, Tokens, TokensList } from "marked";
import { Language } from "@/lib/language";
import { PageId, PAGES } from "./pages";

export type Block = { kind: "html"; html: string } | { kind: "example"; code: string } | { kind: "figure"; name: string };
export interface Heading { id: string; title: string; level: number }
/** A piece of the text under one heading, for the search */
export interface Passage extends Heading { page: PageId; text: string }
export interface Page { id: PageId; title: string; blocks: Block[]; headings: Heading[]; passages: Passage[] }

const FILES: Record<Language, Record<PageId, string>> = {
  en: { guide: "docs/guide.md", script: "parser/docs.md", technical: "docs/technical.md" },
  sl: { guide: "docs/guide.sl.md", script: "docs/script.sl.md", technical: "docs/technical.sl.md" },
};

/** The same ids as on GitHub, so links in the files work in both places */
const slug = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");
const plain = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

function toHtml(tokens: Token[]): string {
  const html = marked.parser(Object.assign([...tokens], { links: {} }) as TokensList);
  return html
    .replace(/<h([2-4])>(.*?)<\/h\1>/g, (_, level, inner) => `<h${level} id="${slug(plain(inner))}">${inner}</h${level}>`)
    // on GitHub the links lead to the files
    .replace(/href="[^"#]*guide(?:\.sl)?\.md/g, `href="${PAGES.guide.path}`)
    .replace(/href="[^"#]*technical(?:\.sl)?\.md/g, `href="${PAGES.technical.path}`)
    .replace(/href="[^"#]*(?:docs|script\.sl)\.md/g, `href="${PAGES.script.path}`)
    .replace(/<table>([\s\S]*?)<\/table>/g, '<div class="table"><table>$1</table></div>');
}

/** Notes are written as on GitHub: > [!TIP] */
function callout(token: Tokens.Blockquote): string | null {
  const [, kind, rest] = token.text.match(/^\[!(TIP|NOTE|WARNING)\]\s*([\s\S]*)$/) ?? [];
  return kind ? `<aside class="${kind.toLowerCase()}">${marked.parse(rest, { async: false })}</aside>` : null;
}

/** One of our Markdown files. Scripts become examples to run, and comments such as <!-- figure: candles --> become drawings. */
export async function loadPage(id: PageId, language: Language): Promise<Page> {
  const source = await readFile(path.join(process.cwd(), "..", FILES[language][id]), "utf8");
  const page: Page = { id, title: "", blocks: [], headings: [], passages: [] };
  let waiting: Token[] = [];
  const add = (block?: Block) => {
    if (waiting.length > 0) page.blocks.push({ kind: "html", html: toHtml(waiting) });
    waiting = [];
    if (block) page.blocks.push(block);
  };

  for (const token of marked.lexer(source)) {
    if (token.type === "heading") {
      const title = plain(marked.parseInline(token.text, { async: false }));
      if (token.depth === 1) { page.title = title; continue; }
      const heading = { id: slug(title), title, level: token.depth };
      if (token.depth < 4) page.headings.push(heading);
      page.passages.push({ ...heading, page: id, text: "" });
    } else if (page.passages.length > 0 && token.type !== "html") {
      page.passages[page.passages.length - 1].text += ` ${token.type === "code" ? token.text : plain(marked.parser(Object.assign([token], { links: {} }) as TokensList))}`.replace(/\s+/g, " ");
    }

    const figure = token.type === "html" && token.text.match(/<!--\s*figure:\s*([\w-]+)\s*-->/)?.[1];
    const note = token.type === "blockquote" ? callout(token as Tokens.Blockquote) : null;
    if (figure) add({ kind: "figure", name: figure });
    else if (token.type === "code" && token.lang === "dsl") add({ kind: "example", code: token.text });
    // MathML, which browsers draw without any styles or fonts of ours
    else if (token.type === "code" && token.lang === "math") add({ kind: "html", html: `<div class="formula">${katex.renderToString(token.text, { displayMode: true, output: "mathml" })}</div>` });
    else if (note) add({ kind: "html", html: note });
    else waiting.push(token);
  }
  add();
  return page;
}
