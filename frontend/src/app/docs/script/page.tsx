import type { Metadata } from "next";
import DocsPage from "@/components/docs/DocsPage";

export const metadata: Metadata = { title: "Script language – Stocks Monitor" };

export default function ScriptLanguage() {
  return <DocsPage id="script" />;
}
