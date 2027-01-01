"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import { Language, t } from "@/lib/language";
import { Look, LOOK_CLASS, readCookie, savedTheme, toLook } from "@/lib/look";
import Brand from "@/components/terminal/Brand";
import Contents, { Tabs } from "./Contents";
import type { Heading, Passage } from "./load";
import type { PageId } from "./pages";

/** The frame of the documentation, in the same layout and colors as the charts */
export default function Shell({ look: first, language, page, headings, passages, children }: {
  look: Look; language: Language; page: PageId; headings: Heading[]; passages: Passage[]; children: ReactNode;
}) {
  const router = useRouter();
  const [look, setLook] = useState(first);
  const classic = look === "classic";

  // The settings can change in another tab while this one stays open
  useEffect(() => {
    const dark = matchMedia("(prefers-color-scheme: dark)");
    const follow = () => {
      document.documentElement.dataset.theme = savedTheme();
      setLook(toLook(readCookie("look") ?? (matchMedia("(width < 48rem)").matches ? "classic" : undefined))); // as in the app
      const chosen = readCookie("language") === "sl" ? "sl" : "en";
      if (chosen !== language) router.refresh();
    };
    follow();
    dark.addEventListener("change", follow);
    window.addEventListener("storage", follow);
    window.addEventListener("focus", follow);
    document.addEventListener("visibilitychange", follow);
    return () => {
      dark.removeEventListener("change", follow);
      window.removeEventListener("storage", follow);
      window.removeEventListener("focus", follow);
      document.removeEventListener("visibilitychange", follow);
    };
  }, [language, router]);

  const back = <Link href="/" className="whitespace-nowrap text-sm font-semibold text-accent underline">{t("Back to the charts", undefined, language)}</Link>;
  return (
    <main className={`manual min-h-dvh bg-page text-ink ${LOOK_CLASS[look]}`}>
      {classic && (
        <header className="sticky top-0 z-20 flex h-12 items-center gap-4 border-b border-line bg-panel px-3 max-md:hidden">
          <Brand className="max-w-48 shrink-0" />
          <Tabs page={page} language={language} flat />
          <span className="ml-auto">{back}</span>
        </header>
      )}
      <div className={`flex flex-col ${classic ? "md:flex-row-reverse" : "md:flex-row"}`}>
        <Contents language={language} page={page} headings={headings} passages={passages} look={look}>
          <Brand className="mb-3 max-md:hidden" />
          {back}
        </Contents>
        <article className="docs surface min-w-0 flex-1 bg-panel px-4 py-7 md:min-h-dvh md:px-10 md:py-9">
          <div className="mx-auto max-w-[48rem]">{children}</div>
        </article>
      </div>
    </main>
  );
}
