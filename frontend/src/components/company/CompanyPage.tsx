import { ReactNode } from "react";
import { t } from "@/lib/language";
import { Button, Icon } from "../terminal/ui";

/** A company, or something else with a price, in the middle of the page. The way back leads to the table. */
export default function CompanyPage({ name, heading, onBack, children }: { name: string; heading: ReactNode; onBack: () => void; children: ReactNode }) {
  return (
    <section aria-label={name} className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-center gap-2 border-b border-line py-1.5 pl-1.5 pr-3">
        <Button title={t("Back to all companies (Esc)")} aria-label={t("Back to all companies (Esc)")} onClick={onBack}><Icon name="left" /><span className="max-md:hidden">{t("All companies")}</span></Button>
        {heading}
      </header>
      {children}
    </section>
  );
}
