"use client";

import { useState } from "react";
import type { UstQuoten, VerkaufTabelle } from "@/lib/verkaeufe/tabelle";
import { jahresVergleiche, vergleichZeilen, type EurMonat } from "@/lib/verkaeufe/eurVergleich";
import { monatName } from "./MonatBlick";

const eur = (n: number | null) => (n === null ? "fehlt" : `${n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);
const diff = (a: number | null, b: number | null) => (a === null || b === null ? "–" : `${a - b >= 0 ? "+" : "−"}${Math.abs(a - b).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);

interface Antwort { euer: EurMonat[]; privat: Record<string, number>; privatAb: string }

/** Tabelle und EÜR nebeneinander: Umsatz, Unterschied, Privatverkäufe getrennt und das Ergebnis. Nur Anzeige. */
export function EurGegenueber({ t, heute, quoten }: { t: VerkaufTabelle; heute: string; quoten?: UstQuoten }) {
  const [d, setD] = useState<Antwort | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  async function laden() {
    if (d) return;
    const r = await fetch("/api/ebay-verkaeufe/eur-vergleich").catch(() => null);
    if (r?.ok) setD((await r.json()) as Antwort);
    else setFehler("Konnte die EÜR-Werte nicht laden.");
  }
  const zeilen = d ? vergleichZeilen(t, d.euer, d.privat, d.privatAb, heute, quoten).reverse() : [];
  const jahre = jahresVergleiche(zeilen);
  return (
    <details className="vk-abgleich" onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && void laden()}>
      <summary>EÜR gegenüberstellen: Umsatz, Privatverkäufe, Ergebnis</summary>
      {fehler && <p className="vk-err">{fehler}</p>}
      {!d && !fehler && <p className="bst-sub">Lädt …</p>}
      {d && (
        <div style={{ display: "grid", gap: 10, overflowX: "auto" }}>
          <table className="vk-mini">
            <thead><tr><th>Jahr (nur Monate mit beiden)</th><th>Umsatz Tabelle</th><th>Umsatz EÜR</th><th>Unterschied</th><th>davon privat (LEC)</th><th>Gewinn Tabelle</th><th>Ergebnis EÜR</th><th>Unterschied</th></tr></thead>
            <tbody>
              {jahre.map((j) => (
                <tr key={j.jahr}><td>{j.jahr} ({j.monate} Monate)</td><td>{eur(j.tabelleUmsatz)}</td><td>{eur(j.eurUmsatz)}</td><td>{diff(j.eurUmsatz, j.tabelleUmsatz)}</td><td>{j.privat ? eur(j.privat) : "–"}</td><td>{eur(j.tabelleGewinn)}</td><td>{eur(j.eurErgebnis)}</td><td>{diff(j.eurErgebnis, j.tabelleGewinn)}</td></tr>
              ))}
            </tbody>
          </table>
          <table className="vk-mini">
            <thead><tr><th>Monat</th><th>Umsatz Tabelle</th><th>Umsatz EÜR</th><th>Unterschied</th><th>davon privat (LEC)</th><th>Unterschied ohne privat</th><th>Gewinn Tabelle</th><th>Ergebnis EÜR</th></tr></thead>
            <tbody>
              {zeilen.map((z) => (
                <tr key={z.monat}>
                  <td>{monatName(z.monat)}{z.vorlaeufig ? " (vorläufig)" : ""}</td>
                  <td>{eur(z.tabelleUmsatz)}</td><td>{eur(z.eurUmsatz)}</td><td>{diff(z.eurUmsatz, z.tabelleUmsatz)}</td>
                  <td>{z.privat === null ? "nicht erfasst" : eur(z.privat)}</td>
                  <td>{z.eurUmsatz === null || z.tabelleUmsatz === null ? "–" : diff(z.eurUmsatz - (z.privat ?? 0), z.tabelleUmsatz)}</td>
                  <td>{eur(z.tabelleGewinn)}</td><td>{eur(z.eurErgebnis)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="bst-sub">„Fehlt“ heißt: dafür gibt es keinen Wert, nicht 0. Die EÜR zählt nach Zahlungseingang, die Tabelle nach eBay-Monat, daher kleine Unterschiede. Privatverkäufe stehen nicht im Gewerbegewinn; LEC erfasst sie erst seit Oktober 2026. Ab 2027 rechnet die Tabelle den Gewinn ohne Umsatzsteuer, die EÜR-Zahlen davor brutto.</p>
        </div>
      )}
    </details>
  );
}
