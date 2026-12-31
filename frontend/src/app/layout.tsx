import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stocks Monitor",
  description: "The Ljubljana and Zagreb stock exchanges on one screen",
};

// Set before the first paint, so that a dark page does not flash white
const SET_THEME = `document.documentElement.dataset.theme =
  localStorage.getItem("theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: SET_THEME }} /></head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
