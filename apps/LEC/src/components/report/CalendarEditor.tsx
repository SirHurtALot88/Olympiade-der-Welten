"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

/** Termine für den Morgenbericht: ansehen, hinzufügen, löschen. Am Tag des Termins steht er im Bericht. */
export function CalendarEditor({ items, today }: { items: { day: string; text: string }[]; today: string }) {
  const router = useRouter();
  const [day, setDay] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function add() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/heute/termine", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ day, text }) });
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) setMsg(d?.error ?? "Nicht gespeichert.");
      else {
        setDay("");
        setText("");
        router.refresh();
      }
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(t: { day: string; text: string }) {
    if (!confirm(`Termin „${t.text}“ löschen?`)) return;
    setBusy(true);
    await fetch(`/api/heute/termine?day=${encodeURIComponent(t.day)}&text=${encodeURIComponent(t.text)}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    router.refresh();
  }

  const future = items.filter((i) => i.day >= today);
  const past = items.filter((i) => i.day < today);
  return (
    <div className="heute-cal">
      {items.length === 0 && <p className="bst-sub">Keine Termine eingetragen.</p>}
      <ul className="heute-list">
        {[...future, ...past].map((t) => (
          <li key={`${t.day}|${t.text}`} className={t.day < today ? "is-past" : undefined}>
            <div>
              <b>{dmy(t.day)}</b> {t.text}
              {t.day < today && <span className="bst-sub"> · vorbei</span>}
            </div>
            <button type="button" className="tax-del" title="Termin löschen" aria-label={`Termin ${t.text} löschen`} disabled={busy} onClick={() => remove(t)}>×</button>
          </li>
        ))}
      </ul>
      <div className="heute-form heute-cal-form">
        <label>Datum<input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label>
        <label className="heute-cal-text">Text<input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder="z. B. Wiedervorlage Billbee-Antwort" /></label>
        <button type="button" className="bst-btn pri" disabled={busy || !day || !text.trim()} onClick={add}>Termin speichern</button>
        {msg && <span className="bst-sub">{msg}</span>}
      </div>
    </div>
  );
}
