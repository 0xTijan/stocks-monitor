import Link from "next/link";
import { cookies } from "next/headers";
import { Language, t, Text } from "@/lib/language";
import { toLook } from "@/lib/look";
import Example from "./Example";
import Figure from "./Figure";
import { loadPage, PageId, PATHS } from "./load";
import Shell from "./Shell";

export const PAGE_NAMES: Record<PageId, Text> = { guide: "Guide", script: "Script language" };
const ABOUT: Record<PageId, Text> = { guide: "What everything does, and the keyboard keys", script: "Every command, indicator and example" };

/** One page of the documentation, in the chosen language */
export default async function DocsPage({ id }: { id: PageId }) {
  const saved = await cookies();
  const language: Language = saved.get("language")?.value === "sl" ? "sl" : "en";
  const [guide, script] = await Promise.all([loadPage("guide", language), loadPage("script", language)]);
  const page = id === "guide" ? guide : script;
  const other = id === "guide" ? script : guide;
  return (
    <Shell key={language} look={toLook(saved.get("look")?.value)} language={language} page={id} headings={page.headings} passages={[...page.passages, ...other.passages]}>
      <h1>{page.title}</h1>
      {page.blocks.map((b, i) => b.kind === "html" ? <div key={i} className="text" dangerouslySetInnerHTML={{ __html: b.html }} />
        : b.kind === "example" ? <Example key={i} code={b.code} language={language} /> : <Figure key={i} name={b.name} language={language} />)}
      <Link href={PATHS[other.id]} className="next mt-12 flex items-center justify-between gap-4 rounded-2xl border border-line px-5 py-4 hover:bg-raised">
        <span><span className="block font-display text-lg font-semibold">{t(PAGE_NAMES[other.id], undefined, language)}</span><span className="block text-sm text-muted">{t(ABOUT[other.id], undefined, language)}</span></span>
        <span aria-hidden className="text-2xl text-muted">→</span>
      </Link>
    </Shell>
  );
}
