"use client";

import { useEffect, useRef } from "react";
import { Drawing, Tool, TOOLS } from "@/lib/drawings";
import { ColorPicker } from "./IndicatorDialogs";
import { IconButton, IconName, inputClass } from "./ui";

export function DrawingBar({ tool, disabled, count, onTool, onClear, className }: {
  tool: Tool; disabled: boolean; count: number; onTool: (t: Tool) => void; onClear: () => void; className: string;
}) {
  return (
    <div role="toolbar" aria-label="Drawing tools" className={`shrink-0 gap-0.5 border-line bg-panel p-1 ${className}`}>
      {TOOLS.map((t) => (
        <IconButton key={t.tool} icon={t.tool as IconName} label={t.name} active={tool === t.tool} disabled={disabled} onClick={() => onTool(t.tool)} />
      ))}
      <IconButton icon="trash" label="Remove all drawings from this chart" disabled={disabled || count === 0} onClick={onClear} />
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
    <div className="absolute left-1/2 top-12 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-1 rounded-md border border-line bg-raised p-1 shadow-xl">
      {drawing.type === "text" && (
        <input ref={input} className={`${inputClass} w-40`} placeholder="Text" aria-label="Text" maxLength={120}
          value={drawing.text ?? ""} onChange={(e) => onChange({ ...drawing, text: e.target.value })} />
      )}
      <ColorPicker value={drawing.color} onChange={(color) => onChange({ ...drawing, color })} />
      <IconButton icon="trash" label="Delete drawing" onClick={onDelete} />
    </div>
  );
}
