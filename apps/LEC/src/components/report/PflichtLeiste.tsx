"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MorningEntry } from "@/lib/report/morning";
import { dm } from "./heuteFormat";

/** Steuer, Termine, fertige Tests und der Einkauf-Hinweis als schmale Chips mit Häkchen; Abhaken über dieselbe Route wie die alte Liste. */
export function PflichtLeiste({ entries, today }: { entries: MorningEntry[]; today: string }) {
  const router = useRouter();
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function toggle(e: MorningEntry, value: boolean) {
    setBusy(e.key);
    setMsg(null);
    setTicked((t) => ({ ...t, [e.key]: value }));
    try {
      const r = await fetch("/api/heute/erledigt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: e.key, kind: e.kind, title: e.title, done: value }) });
      if (!r.ok) throw new Error();
      router.refresh();
    } catch {
      setTicked((t) => ({ ...t, [e.key]: !value }));
      setMsg("Nicht gespeichert, bitte noch einmal.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="hx-pflicht" id="pflicht">
      <span className="hx-h3">Pflicht</span>
      {entries.length === 0 && <span className="hx-mute">Nichts offen.</span>}
      {entries.map((e) => {
        const on = ticked[e.key] ?? false;
        const frist = e.key.startsWith("steuer:frist:");
        return (
          <label key={e.key} className={`hx-chip${on ? " done" : ""}${frist ? " frist" : ""}`} title={frist ? "Abhaken = Voranmeldung abgegeben" : "Abhaken = erledigt"}>
            <input type="checkbox" checked={on} disabled={busy === e.key} aria-label={`${e.title} abhaken`} onChange={(ev) => void toggle(e, ev.target.checked)} />
            <span>
              <b>{e.title}</b> · {e.detail}
              {e.since && e.since < today && <em> · offen seit {dm(e.since)}</em>}
            </span>
            {frist && e.due && <span className="hx-pill warn">fällig {dm(e.due)}</span>}
            {e.href !== "/heute" && <Link className="hx-pill mkt" href={e.href} onClick={(ev) => ev.stopPropagation()}>öffnen ↗</Link>}
          </label>
        );
      })}
      {msg && <span className="hx-fehler">{msg}</span>}
    </div>
  );
}
