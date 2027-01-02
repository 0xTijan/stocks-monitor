import { useEffect, useState } from "react";
import { loadNewsTitles } from "@/lib/api";
import { NewsTitle } from "@/lib/articles";
import { getLanguage } from "@/lib/language";

const NONE: NewsTitle[] = [];

/** The news of one company for the marks on its chart, or none without an ISIN. Loaded again when `refresh` changes. */
export function useTitles(isin: string | undefined, refresh: unknown): NewsTitle[] {
  const [found, setFound] = useState<{ isin: string; titles: NewsTitle[] } | null>(null);
  const language = getLanguage();
  useEffect(() => {
    if (!isin) return;
    let active = true;
    loadNewsTitles(isin, language).then((titles) => { if (active) setFound({ isin, titles }); }, () => {}); // the chart is fine without them
    return () => { active = false; };
  }, [isin, language, refresh]);
  return found && found.isin === isin ? found.titles : NONE;
}
