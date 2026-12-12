"use client";

import { useCallback, useEffect, useState } from "react";
import type { VatTestId, VatTestResults, VatTestRun } from "@/lib/ebay/vatTest";

const fmtTime = (iso: string) => new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(iso));

/** Angebot aus Chris' Screenshot vom 08.12.2026 (3x Geisteroger und Schneehase, 0 Verkäufe). */
const DEFAULT_ITEM = "227629770496";

const TESTS: { id: VatTestId; name: string; text: string }[] = [
  { id: "S1", name: "S1: nur lesen", text: "Umsatzsteuer-Status des eBay-Kontos, Steuer am Angebot, USt-Index des verknüpften Billbee-Artikels." },
  { id: "S2", name: "S2: Steuer 19 % und zurück", text: "Setzt die Steuer an genau diesem Angebot auf 19 %, liest zurück, stellt sofort den Anfangswert wieder her. Bestand bleibt unberührt." },
];

function Ergebnis({ run }: { run: VatTestRun }) {
  return (
    <div style={{ marginTop: 6 }}>
      <div>
        <b className={run.ok ? "up" : "down"}>{run.ok ? "bestanden" : "nicht bestanden"}</b>{" "}
        <span style={{ color: "var(--muted)" }}>
          (Angebot {run.itemId}, {fmtTime(run.at)})
        </span>
      </div>
      <ul style={{ margin: "4px 0 0 18px", padding: 0, lineHeight: 1.6 }}>
        {run.steps.map((s, i) => (
          <li key={i}>
            {s.ok === true ? "✅" : s.ok === false ? "❌" : "ℹ️"} <b>{s.name}</b>: {s.detail}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Steuer-Prüfläufe an einem eBay-Angebot (S1 lesen, S2 19 % setzen und zurück). */
export function EbaySteuerTests() {
  const [itemId, setItemId] = useState(DEFAULT_ITEM);
  const [results, setResults] = useState<VatTestResults>({});
  const [running, setRunning] = useState<VatTestId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/ebay/vattests", { cache: "no-store" });
      if (res.ok) setResults(((await res.json()) as { results: VatTestResults }).results);
    } catch {
      /* Anzeige bleibt leer */
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function run(id: VatTestId) {
    if (
      id === "S2" &&
      !window.confirm(
        `S2 setzt die Steuer am eBay-Angebot ${itemId} für einige Sekunden auf 19 % und stellt sie dann zurück. Bis 31.12. bist du Kleinunternehmer: ein Kauf genau in diesen Sekunden würde 19 % ausweisen. Starten?`
      )
    )
      return;
    setRunning(id);
    setError(null);
    try {
      const res = await fetch("/api/ebay/vattests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, itemId: itemId.trim() }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? `HTTP ${res.status}`);
      setResults(body.results);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Prüflauf fehlgeschlagen.");
      await load();
    } finally {
      setRunning(null);
    }
  }

  return (
    <>
      <p className="bst-sub">Ab 01.01.2027: neue Angebote mit 19 %, Altware ohne Steuerausweis. Hier prüfen wir an einem Angebot, ob LEC die Steuer bei eBay ändern kann und was Billbee davon sieht.</p>
      <label style={{ fontSize: 12.5, display: "flex", gap: 8, alignItems: "center", margin: "6px 0" }}>
        eBay-Artikelnummer
        <input value={itemId} onChange={(e) => setItemId(e.target.value)} inputMode="numeric" style={{ width: 150 }} />
      </label>
      {error && <div className="bst-note">{error}</div>}
      {TESTS.map((t) => (
        <div key={t.id} style={{ fontSize: 12.5, margin: "10px 0" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button type="button" className="chip" onClick={() => void run(t.id)} disabled={running !== null || !/^\d{9,15}$/.test(itemId.trim())}>
              {running === t.id ? "Läuft…" : `${t.name} starten`}
            </button>
            <span style={{ color: "var(--muted)" }}>{t.text}</span>
          </div>
          {results[t.id] && <Ergebnis run={results[t.id]!} />}
        </div>
      ))}
    </>
  );
}
