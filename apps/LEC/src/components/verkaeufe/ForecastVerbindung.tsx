"use client";

import { useState } from "react";
import { monatName } from "./MonatBlick";

interface Summe { umsatz: number; wareneinkauf: number; gebuehren: number; betriebskosten: number; ergebnisNachUst: number }
interface Antwort {
  an: boolean;
  abgeleitet: { jahr: number; monat: number }[];
  vergleich: { jahr: number; monat: number; euer: Omit<Summe, "ergebnisNachUst">; tabelle: Omit<Summe, "ergebnisNachUst"> }[];
  vorher: Record<string, Summe>;
  nachher: Record<string, Summe>;
}
const eur = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 0 })} €`;
const POSTEN: { k: keyof Omit<Summe, "ergebnisNachUst">; l: string }[] = [{ k: "umsatz", l: "Umsatz" }, { k: "wareneinkauf", l: "Wareneinkauf" }, { k: "gebuehren", l: "Gebühren" }, { k: "betriebskosten", l: "Betriebskosten" }];

/** Forecast-Verbindung: zeigt, wie gut die Tabelle zur echten EÜR passt, und was der Forecast mit und ohne die Tabelle rechnet. Schalter standardmäßig aus. */
export function ForecastVerbindung() {
  const [d, setD] = useState<Antwort | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function laden() {
    if (d || busy) return;
    setBusy(true);
    const r = await fetch("/api/forecast/aus-verkaeufe").catch(() => null);
    if (r?.ok) setD((await r.json()) as Antwort);
    else setFehler("Konnte die Gegenüberstellung nicht laden.");
    setBusy(false);
  }
  async function schalten(an: boolean) {
    setBusy(true);
    const r = await fetch("/api/forecast/aus-verkaeufe", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ an }) }).catch(() => null);
    if (r?.ok && d) setD({ ...d, an });
    else setFehler("Schalter nicht gesetzt.");
    setBusy(false);
  }
  return (
    <details className="vk-abgleich" onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && void laden()}>
      <summary>Forecast verbinden: Tabelle gegen EÜR, vorher und nachher</summary>
      {fehler && <p className="vk-err">{fehler}</p>}
      {!d && !fehler && <p className="bst-sub">Lädt …</p>}
      {d && (
        <div style={{ display: "grid", gap: 10 }}>
          <p className="bst-sub">Ist der Schalter an, rechnet der Forecast für abgeschlossene Monate ohne echte EÜR mit der Tabelle (als „vorläufig“). Echte EÜR hat Vorrang, der laufende Monat wird nie eingespeist. Aktuell: <b>{d.an ? "an" : "aus"}</b>.</p>
          <div className="vk-tools">
            <button type="button" className="vk-btn primaer" disabled={busy} onClick={() => void schalten(!d.an)}>{d.an ? "Ausschalten" : "Einschalten"}</button>
            <span>{d.abgeleitet.length} abgeschlossene Monate in der Tabelle könnten einspringen, {d.vergleich.length} davon haben schon eine echte EÜR zum Vergleichen.</span>
          </div>
          {d.vergleich.length > 0 && (
            <table className="vk-mini">
              <thead><tr><th>Monat</th>{POSTEN.map((p) => <th key={p.k}>{p.l}: EÜR / Tabelle</th>)}</tr></thead>
              <tbody>
                {d.vergleich.slice(-6).map((v) => (
                  <tr key={`${v.jahr}-${v.monat}`}>
                    <td>{monatName(`${v.jahr}-${String(v.monat + 1).padStart(2, "0")}`)}</td>
                    {POSTEN.map((p) => <td key={p.k}>{eur(v.euer[p.k])} / {eur(v.tabelle[p.k])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <table className="vk-mini">
            <thead><tr><th>Forecast</th><th>Umsatz vorher → nachher</th><th>Ergebnis nach USt vorher → nachher</th></tr></thead>
            <tbody>
              {Object.keys(d.vorher).map((j) => (
                <tr key={j}><td>{j}</td><td>{eur(d.vorher[j].umsatz)} → {eur(d.nachher[j].umsatz)}</td><td>{eur(d.vorher[j].ergebnisNachUst)} → {eur(d.nachher[j].ergebnisNachUst)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="bst-sub">„Nachher“ unterscheidet sich nur durch Monate ohne echte EÜR; der Januar springt erst nach Monatsende ein.</p>
        </div>
      )}
    </details>
  );
}
