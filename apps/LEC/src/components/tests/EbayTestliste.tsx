"use client";

import { useCallback, useEffect, useState } from "react";
import type { EbayTestDef, TestState, TestStatusMap } from "@/lib/ebay/testplan";

interface ApiState {
  tests: EbayTestDef[];
  testStatus: TestStatusMap;
}

const fmtTime = (iso: string) => new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(iso));
const STATE_LABEL: Record<TestState, string> = { offen: "offen", bestanden: "bestanden", abgebrochen: "abgebrochen" };

/** Die eBay-Prüfpunkte T1 bis T10 (früher in den Einstellungen): Status und Notiz von Hand setzen. */
export function EbayTestliste() {
  const [data, setData] = useState<ApiState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/ebay/status", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = (await res.json()) as ApiState;
      setData(d);
      setNotes(Object.fromEntries(Object.entries(d.testStatus).map(([id, e]) => [id, e.note])));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Stand nicht abrufbar.");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function setTest(id: string, state: TestState) {
    setError(null);
    try {
      const res = await fetch("/api/ebay/tests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, state, note: notes[id] ?? "" }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? `HTTP ${res.status}`);
      setData((d) => (d ? { ...d, testStatus: body.testStatus } : d));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Speichern fehlgeschlagen.");
    }
  }

  const input = { width: "100%", padding: "4px 6px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit" } as const;

  return (
    <>
      <p className="bst-sub">
        Der Reihe nach, jeder Test mit Abbruchkriterium. Schreibende Tests (T6 bis T10) erst nach zwei Wochen Lesen ohne Abweichung. Status von Hand setzen. Die Anmeldung bei eBay und der Test T1 stehen in den Einstellungen.
      </p>
      {error && <div className="bst-note">{error}</div>}
      {!data && !error && <p className="bst-sub">Lädt …</p>}
      {data && (
        <div className="tax-scroll">
          <table className="tax-table">
            <thead>
              <tr><th>Test</th><th>Erfolg, wenn …</th><th>Abbruch, wenn …</th><th>Status</th><th>Notiz</th></tr>
            </thead>
            <tbody>
              {data.tests.map((t) => {
                const e = data.testStatus[t.id];
                return (
                  <tr key={t.id}>
                    <td>
                      <b>{t.id}</b> {t.name}
                      {t.writes && <span className="bst-sub"> (schreibt)</span>}
                    </td>
                    <td>{t.success}</td>
                    <td>{t.abort}</td>
                    <td>
                      <select value={e.state} onChange={(ev) => void setTest(t.id, ev.target.value as TestState)} style={input} aria-label={`Status ${t.id}`}>
                        {(Object.keys(STATE_LABEL) as TestState[]).map((s) => <option key={s} value={s}>{STATE_LABEL[s]}</option>)}
                      </select>
                      {e.at && <div className="bst-sub">{fmtTime(e.at)}</div>}
                    </td>
                    <td>
                      <input
                        style={input}
                        value={notes[t.id] ?? ""}
                        maxLength={500}
                        onChange={(ev) => setNotes({ ...notes, [t.id]: ev.target.value })}
                        onBlur={() => {
                          if ((notes[t.id] ?? "") !== e.note) void setTest(t.id, e.state);
                        }}
                        aria-label={`Notiz ${t.id}`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
