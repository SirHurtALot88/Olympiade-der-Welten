"use client";

import { useCallback, useEffect, useState } from "react";
import type { ApiTestId, ApiTestResults, ApiTestRun } from "@/lib/billbee/apiTests";

const fmtTime = (iso: string) => new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(iso));

const TESTS: { id: ApiTestId; name: string; text: string }[] = [
  { id: "B1", name: "B1: nur lesen", text: "Welche Artikelfelder lässt Billbee per API ändern (USt-Index, deaktiviert)? Gibt es den Testartikel LEC-Test?" },
  {
    id: "B2",
    name: "B2: schreiben am Testartikel",
    text: "Nur am Testartikel LEC-Test (per SKU oder Name gefunden, ohne Shop-Verbindung): Bestand −2 und zurück; USt-Index und „deaktiviert“ nur, falls Billbee sie per API zulässt.",
  },
  { id: "B3", name: "B3: Steuer der Bestellungen (nur lesen)", text: "Woher nimmt Billbee die Steuer einer Bestellung: vom Billbee-Artikel oder von eBay? Liest die Bestellungen der letzten 30 Tage." },
];

function Ergebnis({ run }: { run: ApiTestRun }) {
  return (
    <div style={{ marginTop: 6 }}>
      <div>
        <b className={run.ok ? "up" : "down"}>{run.ok ? "bestanden" : "nicht bestanden"}</b> <span style={{ color: "var(--muted)" }}>({fmtTime(run.at)})</span>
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

/** Billbee-Prüfläufe B1 (lesen) und B2 (schreiben am Testartikel): ein Knopf je Test, Ergebnis je Schritt. */
export function BillbeeApiTests() {
  const [results, setResults] = useState<ApiTestResults>({});
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/billbee/apitests", { cache: "no-store" });
      if (res.ok) setResults(((await res.json()) as { results: ApiTestResults }).results);
    } catch {
      /* Anzeige bleibt leer */
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function run(id: ApiTestId) {
    if (id === "B2" && !window.confirm("B2 ändert den Billbee-Testartikel LEC-Test (und nur diesen) und stellt ihn danach zurück. Starten?")) return;
    setRunning(id);
    setError(null);
    try {
      const res = await fetch("/api/billbee/apitests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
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
      <p className="bst-sub">
        Automatische Prüfläufe für das Schreiben in Billbee (Grundlage für die Umschaltliste § 25a und das Deaktivieren beendeter Angebote). B2 geht nie an echte Artikel.
      </p>
      {error && <div className="bst-note">{error}</div>}
      {TESTS.map((t) => (
        <div key={t.id} style={{ fontSize: 12.5, margin: "10px 0" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button type="button" className="chip" onClick={() => void run(t.id)} disabled={running !== null}>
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
