"use client";

import { t } from "@/lib/language";
import { useEffect, useState } from "react";
import { loadPhoneCodes, PhoneCode } from "@/lib/api";
import { Button, Dialog } from "./ui";

/** QR code with the address of this computer */
export default function PhoneDialog({ onClose }: { onClose: () => void }) {
  const [codes, setCodes] = useState<{ home: PhoneCode | null; away: PhoneCode | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [away, setAway] = useState(false);
  useEffect(() => { loadPhoneCodes().then(setCodes).catch(() => setFailed(true)); }, []);
  const code = away ? codes?.away : codes?.home;

  return (
    <Dialog title={t("Open on your phone")} onClose={onClose}>
      <div className="flex flex-col items-center gap-4 overflow-y-auto p-5 text-center text-sm">
        {codes?.away && (
          <div role="group" aria-label={t("Where you are")} className="flex gap-1">
            <Button active={!away} onClick={() => setAway(false)}>{t("At home")}</Button>
            <Button active={away} onClick={() => setAway(true)}>{t("Away, with Tailscale")}</Button>
          </div>
        )}
        {code ? (
          <>
            <p>{away ? t("Turn on Tailscale on the phone, then scan this with its camera.") : t("Connect the phone to the same Wi-Fi, then scan this with its camera.")}</p>
            {/* always black on white, so that every camera can read it */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt={`${t("QR code")}: ${code.url}`} src={`data:image/svg+xml,${encodeURIComponent(code.svg)}`} className="w-60 max-w-full rounded-xl bg-white" />
            <p>{t("Or type this address in the phone’s browser:")}<span className="mt-1 block select-all font-mono text-base font-semibold">{code.url}</span></p>
            <p className="text-xs text-muted">{t("The computer must stay on. If the page does not open, allow Node in the computer’s firewall.")}</p>
          </>
        ) : (
          <p className="py-8 text-muted">
            {failed ? t("Could not get the address. Close the app and start it again.") : codes ? t("Connect this computer to your Wi-Fi, then open this again.") : t("Loading…")}
          </p>
        )}
      </div>
    </Dialog>
  );
}
