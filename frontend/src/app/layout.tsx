import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { THEME_CSS, THEME_NAMES } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Stocks Monitor",
  description: "The Ljubljana and Zagreb stock exchanges on one screen",
};

// Set before the first paint, so that a dark page does not flash white
const SET_THEME = `{
  const saved = localStorage.getItem("theme");
  document.documentElement.dataset.theme = ${JSON.stringify(THEME_NAMES)}.includes(saved)
    ? saved : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: THEME_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: SET_THEME }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
