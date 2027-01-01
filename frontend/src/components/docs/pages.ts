import { Text } from "@/lib/language";

/** The pages of the documentation, in order */
export const PAGES = {
  guide: { path: "/docs", name: "Guide", about: "What everything does, and the keyboard keys" },
  script: { path: "/docs/script", name: "Script language", about: "Every command, indicator and example" },
  technical: { path: "/docs/technical", name: "Technical", about: "How the app works inside, for engineers" },
} satisfies Record<string, { path: string; name: Text; about: Text }>;

export type PageId = keyof typeof PAGES;
export const PAGE_IDS = Object.keys(PAGES) as PageId[];
