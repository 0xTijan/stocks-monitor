"use client";

import { useMemo, useState } from "react";
import { t } from "@/lib/language";
import { canWatch } from "@/lib/news";
import { bare, ownIn, OwnIndicator, OwnScript } from "@/lib/own";
import { Position } from "@/lib/portfolio";
import { Country, hasChart } from "@/lib/script";
import Mistake from "../terminal/Mistake";
import ResultsTable from "../terminal/ResultsTable";
import ScriptPicker from "../terminal/ScriptPicker";
import { Button, Icon, IconButton } from "../terminal/ui";
import { useScript } from "../terminal/useMeasures";
import { Section } from "./Insights";

/** What the reports need from the rest of the app */
export interface ReportTools {
  scripts: OwnScript[]; onScripts: (all: OwnScript[]) => void; own: OwnIndicator[]; refresh: number; only: Country | null; /** In the fundamentals focus */ business: boolean;
  /** Opens it in the editor, and runs it */ onRun: (code: string) => void; onEditor: () => void;
}

/** Can a script tell how much money there is? */
const showsMoney = (code: string) => [code, ...ownIn(code).map((x) => x.code)].some((c) => /\bowned\b/.test(bare(c)));

function Report({ script, positions, tools, hideMoney, onOpen, onNumbers }: { script: OwnScript; positions: Position[]; tools: ReportTools; hideMoney: boolean; onOpen: (symbol: string) => void; onNumbers: (symbol: string) => void }) {
  const found = useScript(script, { ready: true, portfolio: positions, own: tools.own, refresh: tools.refresh });
  return (
    <Section title={script.name} about={script.about || undefined} actions={(
      <div className="flex">
        <Button onClick={() => tools.onRun(script.code)}>{hasChart(script.code) ? t("Show the chart") : t("Open the script")}</Button>
        <IconButton icon="close" size={16} label={t("Remove the report {name}", { name: script.name })} onClick={() => tools.onScripts(tools.scripts.map((s) => (s.id === script.id ? { ...s, report: undefined } : s)))} />
      </div>
    )}>
      {!found ? <p className="text-sm text-muted">{t("Calculating…")}</p>
        : found.error ? <div className="text-sm"><Mistake error={found.error} /></div>
        : <ResultsTable items={found.items} current="" onPick={onOpen} onNumbers={onNumbers} hideNumbers={hideMoney && showsMoney(script.code)} />}
    </Section>
  );
}

/** Scripts of the user that are shown on the portfolio page */
export default function Reports({ tools, positions, hideMoney, onOpen, onNumbers }: { tools: ReportTools; positions: Position[]; hideMoney: boolean; onOpen: (symbol: string) => void; onNumbers: (symbol: string) => void }) {
  const [choosing, setChoosing] = useState(false);
  const reports = useMemo(() => tools.scripts.filter((s) => s.report && canWatch(s.code)), [tools.scripts]);
  return (
    <>
      {reports.map((s) => <Report key={s.id} script={s} positions={positions} tools={tools} hideMoney={hideMoney} onOpen={onOpen} onNumbers={onNumbers} />)}
      <div className="flex flex-wrap items-center gap-3 px-1 text-sm">
        <Button className="border border-line" onClick={() => setChoosing(true)}><Icon name="plus" size={16} />{t("Add a report")}</Button>
        {reports.length === 0 && <span className="text-muted">{t("Show the results of your scripts here, for example what you own with a falling trend.")}</span>}
      </div>
      {choosing && <ScriptPicker business={tools.business} use="report" scripts={tools.scripts} only={tools.only} symbol="" onScripts={tools.onScripts} onAdded={() => {}} onEditor={tools.onEditor} onClose={() => setChoosing(false)} />}
    </>
  );
}
