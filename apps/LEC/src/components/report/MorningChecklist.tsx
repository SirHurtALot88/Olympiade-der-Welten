"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { KIND_LABEL, KIND_ORDER, type EntryKind, type MorningEntry } from "@/lib/report/morning";
const dm = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;

export interface DoneItem {
  key: string;
  kind: EntryKind;
  title: string;
  day: string;
}

/** Was das Häkchen bewirkt, als Hinweis am Kästchen. */
function hint(e: { key: string; kind: EntryKind }): string {
  if (e.key.startsWith("steuer:frist:")) return "Abhaken = Voranmeldung abgegeben";
  if (e.kind === "renner") return "Abhaken = 30 Tage Ruhe, danach wieder, falls noch ausverkauft";
  if (e.kind === "markt") return "Abhaken = 7 Tage Ruhe";
  if (e.kind === "kampagne") return "Abhaken = 14 Tage Ruhe";
  if (e.kind === "wachstum") return "Abhaken = 30 Tage Ruhe (LEC kauft nichts selbst)";
  return "Abhaken = erledigt";
}

/** Die Liste „Heute zu tun“ mit Häkchen und darunter „Erledigt“ (Häkchen wieder entfernbar). */
export function MorningChecklist({ entries, done, today }: { entries: MorningEntry[]; done: DoneItem[]; today: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<string | null>(null);

  async function toggle(key: string, kind: EntryKind, title: string, value: boolean) {
    setBusy(key);
    setMsg(null);
    setTicked((t) => ({ ...t, [key]: value }));
    try {
      const r = await fetch("/api/heute/erledigt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, kind, title, done: value }) });
      if (!r.ok) throw new Error();
      router.refresh();
    } catch {
      setTicked((t) => ({ ...t, [key]: !value }));
      setMsg("Nicht gespeichert, bitte noch einmal.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {entries.length === 0 && <p className="bst-sub">Alles erledigt.</p>}
      {KIND_ORDER.map((kind) => {
        const list = entries.filter((e) => e.kind === kind);
        if (list.length === 0) return null;
        return (
          <div key={kind} className="heute-group">
            <h4>{KIND_LABEL[kind]}</h4>
            <ul className="heute-list heute-check">
              {list.map((e) => {
                const on = ticked[e.key] ?? false;
                return (
                  <li key={e.key} className={on ? "is-done" : undefined}>
                    <input type="checkbox" checked={on} disabled={busy === e.key} title={hint(e)} aria-label={`${e.title} abhaken`} onChange={(ev) => toggle(e.key, e.kind, e.title, ev.target.checked)} />
                    <div>
                      <Link href={e.href}>{e.title}</Link>
                      <span className="bst-sub">
                        {e.detail}
                        {e.since && e.since < today && <em> · offen seit {dm(e.since)}</em>}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {msg && <p className="bst-sub">{msg}</p>}
      {done.length > 0 && (
        <details className="heute-done">
          <summary>Erledigt ({done.length})</summary>
          <ul className="heute-list heute-check">
            {done.map((d) => (
              <li key={d.key} className="is-done">
                <input type="checkbox" checked={ticked[d.key] ?? true} disabled={busy === d.key} aria-label={`${d.title} wieder öffnen`} title="Häkchen entfernen = wieder offen" onChange={(ev) => toggle(d.key, d.kind, d.title, ev.target.checked)} />
                <div>
                  <span className="heute-title">{d.title}</span>
                  <span className="bst-sub">{KIND_LABEL[d.kind]} · abgehakt am {dm(d.day)}</span>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
