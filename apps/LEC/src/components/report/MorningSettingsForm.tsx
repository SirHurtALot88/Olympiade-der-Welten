"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HINWEIS_LABEL, type HinweisArt, type HinweisSettings } from "@/lib/report/wachstum";

/** Einstellungen des Morgenberichts: Uhrzeit, ob Marktwert-Sprünge im Bericht stehen, Jahresziel und Wachstums-Hinweise (je einzeln an/aus). */
export function MorningSettingsForm({ hour: hour0, marketAlertsInReport: market0, hinweise: hinweise0 }: { hour: number; marketAlertsInReport: boolean; hinweise: HinweisSettings }) {
  const router = useRouter();
  const [hour, setHour] = useState(String(hour0));
  const [market, setMarket] = useState(market0);
  const [ziel, setZiel] = useState(hinweise0.jahresZiel === null ? "" : String(hinweise0.jahresZiel));
  const jahre = [new Date().getFullYear(), new Date().getFullYear() + 1].map(String);
  const [grenze, setGrenze] = useState(String(hinweise0.gewinnGrenze));
  const [grenzen, setGrenzen] = useState<Record<string, string>>(Object.fromEntries(jahre.map((j) => [j, hinweise0.gewinnGrenzen[j] === undefined ? "" : String(hinweise0.gewinnGrenzen[j])])));
  const [quote, setQuote] = useState(String(hinweise0.einkaufQuoteMax));
  const [an, setAn] = useState<Record<HinweisArt, boolean>>(hinweise0.an);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const zahl = (t: string) => Number(t.replace(/\./g, "").replace(",", "."));

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/heute/settings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hour: Number(hour), marketAlertsInReport: market, hinweise: { jahresZiel: ziel.trim() === "" ? null : zahl(ziel), gewinnGrenze: zahl(grenze), gewinnGrenzen: Object.fromEntries(Object.entries(grenzen).filter(([, v]) => v.trim() !== "").map(([j, v]) => [j, zahl(v)])), einkaufQuoteMax: zahl(quote), an } }) });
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
      <label>
        Jahresziel Umsatz{" "}
        <input type="text" inputMode="numeric" value={ziel} onChange={(e) => setZiel(e.target.value)} aria-label="Jahresziel Umsatz in Euro" placeholder="aus Forecast" style={{ width: 90 }} /> € (leer = Ziel aus dem Forecast; je Monat nach schwachen und starken Monaten verteilt)
      </label>
      <label>
        Bremse ab Jahresgewinn unter{" "}
        <input type="text" inputMode="numeric" value={grenze} onChange={(e) => setGrenze(e.target.value)} aria-label="Grenze Jahresgewinn in Euro" style={{ width: 80 }} /> € oder Einkauf über{" "}
        <input type="text" inputMode="numeric" value={quote} onChange={(e) => setQuote(e.target.value)} aria-label="Grenze Einkaufsquote in Prozent" style={{ width: 50 }} /> % vom Umsatz
      </label>
      <label>
        Gewinngrenze je Jahr (geht vor):{" "}
        {jahre.map((j) => (
          <span key={j}>
            {j}{" "}
            <input type="text" inputMode="numeric" value={grenzen[j] ?? ""} onChange={(e) => setGrenzen({ ...grenzen, [j]: e.target.value })} aria-label={`Gewinngrenze ${j} in Euro`} placeholder="allgemein" style={{ width: 70 }} /> €{" "}
          </span>
        ))}
      </label>
      <span className="bst-sub">Wachstums-Hinweise (nur bei echtem Anlass, LEC kauft nichts und ändert keine Preise):</span>
      {(Object.keys(HINWEIS_LABEL) as HinweisArt[]).map((k) => (
        <label key={k}>
          <input type="checkbox" checked={an[k]} onChange={(e) => setAn({ ...an, [k]: e.target.checked })} /> {HINWEIS_LABEL[k]}
        </label>
      ))}
      <div>
        <button type="button" className="bst-btn" disabled={busy} onClick={save}>Speichern</button>
        {msg && <span className="bst-sub"> {msg}</span>}
      </div>
    </div>
  );
}
