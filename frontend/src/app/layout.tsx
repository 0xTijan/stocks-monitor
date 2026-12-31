import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { cookies } from "next/headers";
import { SYSTEM_THEMES, THEME_CSS, THEME_NAMES } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Stocks Monitor",
  description: "Stock charts, screens and scripts on one page",
};

// Set before the first paint, so that a dark page does not flash white
const SET_THEME = `{
  const saved = localStorage.getItem("theme");
  document.documentElement.dataset.theme = ${JSON.stringify(THEME_NAMES)}.includes(saved)
    ? saved : matchMedia("(prefers-color-scheme: dark)").matches ? "${SYSTEM_THEMES.dark}" : "${SYSTEM_THEMES.light}";
}`;

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = (await cookies()).get("language")?.value === "sl" ? "sl" : "en";
  return (
    <html lang={language} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: THEME_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: SET_THEME }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
