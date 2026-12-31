"use client";

import { t } from "@/lib/language";
import { useState } from "react";
import { Dialog, Icon, inputClass, Menu, MenuItem, PrimaryButton } from "./ui";

export interface NamedLayout { id: string; name: string }

export default function LayoutMenu({ layouts, current, onOpen, onSave, onSaveAs, onDelete }: {
  layouts: NamedLayout[];
  current: string | null;
  onOpen: (id: string) => void;
  onSave: () => void;
  onSaveAs: (name: string) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const active = layouts.find((l) => l.id === current);
  return (
    <>
      <Menu label={t("Layouts")} align="right" button={<><Icon name="layout" /><span className="hidden max-w-32 truncate xl:block">{active?.name ?? t("Layouts")}</span><Icon name="down" size={16} /></>}>
        {(close) => (
          <>
            {layouts.length === 0 && <p className="max-w-60 px-3 py-2 text-sm text-muted">{t("A layout remembers the symbol, timeframe and indicators of a chart.")}</p>}
            {layouts.map((l) => <MenuItem key={l.id} active={l.id === current} onClick={() => { onOpen(l.id); close(); }}>{l.name}</MenuItem>)}
            <div className="border-t border-line">
              {active && <MenuItem onClick={() => { onSave(); close(); }}><Icon name="check" size={16} />{t("Save changes to {name}", { name: active.name })}</MenuItem>}
              <MenuItem onClick={() => { setName(""); close(); }}><Icon name="plus" size={16} />{t("Save as new layout")}</MenuItem>
              {active && <MenuItem onClick={() => { setDeleting(true); close(); }}><Icon name="trash" size={16} />{t("Delete {name}", { name: active.name })}</MenuItem>}
            </div>
          </>
        )}
      </Menu>
      {name !== null && (
        <Dialog title={t("Save as new layout")} onClose={() => setName(null)}>
          <form className="flex gap-2 p-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onSaveAs(name.trim()); setName(null); } }}>
            <input autoFocus className={inputClass} placeholder={t("Layout name")} aria-label={t("Layout name")} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            <PrimaryButton type="submit" disabled={!name.trim()}>{t("Save")}</PrimaryButton>
          </form>
        </Dialog>
      )}
      {deleting && active && (
        <Dialog title={`${t("Delete {name}", { name: active.name })}?`} onClose={() => setDeleting(false)}>
          <div className="flex justify-end gap-2 p-4">
            <button type="button" className="h-9 rounded px-3 text-sm hover:bg-raised" onClick={() => setDeleting(false)}>{t("Keep it")}</button>
            <button type="button" className="h-9 rounded px-3 text-sm font-semibold text-down hover:bg-raised" onClick={() => { onDelete(active.id); setDeleting(false); }}>{t("Delete layout")}</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
