"use client";

import { t } from "@/lib/language";
import { useEffect, useRef } from "react";
import { Drawing, Tool, TOOLS } from "@/lib/drawings";
import { drawingSlot } from "@/lib/theme";
import { ColorPicker } from "./IndicatorDialogs";
import { Button, Icon, IconButton, IconName, inputClass } from "./ui";

export const TOOLS_WIDTH = 45;
const NAMES_WIDTH = 132;

/** Dragging the column wider shows the names; there is no use for sizes in between */
export const toolsWidth = (size: number, old: number | undefined) =>
  size < (old === undefined ? TOOLS_WIDTH + 15 : NAMES_WIDTH - 20) ? undefined : Math.max(NAMES_WIDTH, size);

/** All drawing tools in a column, for the classic layout */
export function DrawingColumn({ tool, disabled, count, width, onTool, onClear }: {
  tool: Tool; disabled: boolean; count: number; width: number | undefined; onTool: (t: Tool) => void; onClear: () => void;
}) {
  const row = width === undefined ? "" : "justify-start! truncate";
  return (
    <div role="toolbar" aria-label={t("Drawing tools")} aria-orientation="vertical" style={{ width: width ?? TOOLS_WIDTH }}
      className="hidden shrink-0 flex-col gap-0.5 overflow-y-auto overflow-x-hidden bg-panel p-1 md:flex">
      {TOOLS.map((x) => (
        <Button key={x.tool} aria-label={t(x.name)} title={t(x.name)} active={tool === x.tool} disabled={disabled} className={row} onClick={() => onTool(x.tool)}>
          <Icon name={x.tool as IconName} />{width !== undefined && <span className="truncate">{t(x.name)}</span>}
        </Button>
      ))}
      <Button aria-label={t("Remove all drawings from this chart")} title={t("Remove all drawings from this chart")} disabled={disabled || count === 0} className={row} onClick={onClear}>
        <Icon name="trash" />{width !== undefined && <span className="truncate">{t("Remove all")}</span>}
      </Button>
    </div>
  );
}

/** Pencil that unfolds into the drawing tools */
export function DrawingBar({ open, tool, disabled, count, onOpen, onTool, onClear }: {
  open: boolean; tool: Tool; disabled: boolean; count: number; onOpen: (open: boolean) => void; onTool: (t: Tool) => void; onClear: () => void;
}) {
  return (
    <div className="relative shrink-0">
      {open && (
        <div role="toolbar" aria-label={t("Drawing tools")} className="absolute bottom-12 left-0 z-20 flex max-w-[calc(100vw-1rem)] gap-0.5 overflow-x-auto rounded-full border border-line bg-panel p-1 shadow-xl shadow-black/15">
          {TOOLS.map((x) => (
            <IconButton key={x.tool} icon={x.tool as IconName} label={t(x.name)} active={tool === x.tool} onClick={() => onTool(x.tool)} />
          ))}
          <IconButton icon="trash" label={t("Remove all drawings from this chart")} disabled={count === 0} onClick={onClear} />
        </div>
      )}
      <Button aria-expanded={open} active={open} disabled={disabled} title={disabled ? t("Drawings need a chart of one company") : t("Draw on the chart")} onClick={() => onOpen(!open)}>
        <Icon name="pencil" /><span className="hidden sm:block">{t("Draw")}</span>
      </Button>
    </div>
  );
}

export function SelectedDrawing({ drawing, onChange, onDelete }: {
  drawing: Drawing; onChange: (d: Drawing) => void; onDelete: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  // Wait until the click that placed the text is over: it moves the focus to the chart
  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), 100);
    return () => clearTimeout(timer);
  }, [drawing.id]);
  return (
    <div className="absolute left-1/2 top-14 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-panel p-1 shadow-xl shadow-black/15">
      {drawing.type === "text" && (
        <input ref={input} className={`${inputClass} w-40`} placeholder={t("Text")} aria-label={t("Text")} maxLength={120}
          value={drawing.text ?? ""} onChange={(e) => onChange({ ...drawing, text: e.target.value })} />
      )}
      <ColorPicker value={drawingSlot(drawing.color)} count={4} onChange={(slot) => onChange({ ...drawing, color: String(slot) })} />
      <IconButton icon="trash" label={t("Delete drawing")} onClick={onDelete} />
    </div>
  );
}
