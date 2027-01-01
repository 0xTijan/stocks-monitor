import Link from "next/link";
import { cookies } from "next/headers";
import { Language, t } from "@/lib/language";
import { toLook } from "@/lib/look";
import Example from "./Example";
import Figure from "./Figure";
import { loadPage } from "./load";
import { PAGE_IDS, PageId, PAGES } from "./pages";
import Shell from "./Shell";

/** One page of the documentation, in the chosen language */
export default async function DocsPage({ id }: { id: PageId }) {
  const saved = await cookies();
  const language: Language = saved.get("language")?.value === "sl" ? "sl" : "en";
  const pages = await Promise.all(PAGE_IDS.map((p) => loadPage(p, language)));
  const at = PAGE_IDS.indexOf(id);
  const page = pages[at];
  const next = PAGES[PAGE_IDS[(at + 1) % PAGE_IDS.length]];
  return (
    <Shell key={language} look={toLook(saved.get("look")?.value)} language={language} page={id} headings={page.headings} passages={[page, ...pages.filter((p) => p !== page)].flatMap((p) => p.passages)}>
      <h1>{page.title}</h1>
      {page.blocks.map((b, i) => b.kind === "html" ? <div key={i} className="text" dangerouslySetInnerHTML={{ __html: b.html }} />
        : b.kind === "example" ? <Example key={i} code={b.code} language={language} /> : <Figure key={i} name={b.name} language={language} />)}
      <Link href={next.path} className="next mt-12 flex items-center justify-between gap-4 rounded-2xl border border-line px-5 py-4 hover:bg-raised">
        <span><span className="block font-display text-lg font-semibold">{t(next.name, undefined, language)}</span><span className="block text-sm text-muted">{t(next.about, undefined, language)}</span></span>
        <span aria-hidden className="text-2xl text-muted">→</span>
      </Link>
    </Shell>
  );
}
