"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Die zwei Einstellungen des Morgenberichts: Uhrzeit und ob Marktwert-Sprünge im Bericht stehen. */
export function MorningSettingsForm({ hour: hour0, marketAlertsInReport: market0 }: { hour: number; marketAlertsInReport: boolean }) {
  const router = useRouter();
  const [hour, setHour] = useState(String(hour0));
  const [market, setMarket] = useState(market0);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/heute/settings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hour: Number(hour), marketAlertsInReport: market }) });
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) setMsg(d?.error ?? "Nicht gespeichert.");
      else {
        setMsg("Gespeichert.");
        router.refresh();
      }
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="heute-form">
      <label>
        Bericht um{" "}
        <select value={hour} onChange={(e) => setHour(e.target.value)} aria-label="Stunde des Morgenberichts">
          {Array.from({ length: 24 }, (_, h) => (
            <option key={h} value={h}>{String(h).padStart(2, "0")}:00 Uhr</option>
          ))}
        </select>{" "}
        (Berliner Zeit)
      </label>
      <label>
        <input type="checkbox" checked={market} onChange={(e) => setMarket(e.target.checked)} /> Marktwert-Sprünge im Morgenbericht (statt als eigene Meldung)
      </label>
      <div>
        <button type="button" className="bst-btn" disabled={busy} onClick={save}>Speichern</button>
        {msg && <span className="bst-sub"> {msg}</span>}
      </div>
    </div>
  );
}
