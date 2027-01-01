import type { Metadata } from "next";
import DocsPage from "@/components/docs/DocsPage";

export const metadata: Metadata = { title: "How the app works – Stocks Monitor" };

export default function Technical() {
  return <DocsPage id="technical" />;
}
