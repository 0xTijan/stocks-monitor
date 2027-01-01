import type { Metadata } from "next";
import DocsPage from "@/components/docs/DocsPage";

export const metadata: Metadata = { title: "Guide – Stocks Monitor" };

export default function Guide() {
  return <DocsPage id="guide" />;
}
