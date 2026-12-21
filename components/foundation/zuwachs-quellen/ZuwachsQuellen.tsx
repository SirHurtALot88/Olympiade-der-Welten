"use client";

import { quellenNetto, quellenZeilen, type ZuwachsQuellen } from "@/lib/training/zuwachs-quellen";
import "./zuwachs-quellen.css";

function zahl(wert: number, stellen: number): string {
  return wert.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
}

function vz(wert: number, stellen = 1): string {
  const gerundet = Math.round(wert * 10 ** stellen) / 10 ** stellen;
  if (gerundet === 0) return zahl(0, stellen);
  return `${gerundet > 0 ? "+" : "−"}${zahl(Math.abs(gerundet), stellen)}`;
}

/**
 * „Woher kommt der Zuwachs“ (Chris, 21.12.): Anteile an den Attributpunkten bis Saisonende, nach Einsätzen in Disziplinen, Training selbst,
 * Einrichtung, Anlage, Entfaltung und Abbau. Zeigt nur, was `prognostiziereSaisonEntwicklung` liefert; ändert keine Wertung.
 */
export function ZuwachsQuellenBlock({ quellen, testId = "zuwachs-quellen" }: { quellen: ZuwachsQuellen | null; testId?: string }) {
  if (!quellen) {
    return (
      <div className="zq" data-testid={testId}>
        <p className="zq-leer">Kein Ziel und keine Prognose für diesen Spieler.</p>
      </div>
    );
  }
  const zeilen = quellenZeilen(quellen);
  const stellenFuer = (punkte: number) => (Math.abs(punkte) < 0.1 && punkte !== 0 ? 2 : 1);
  const maxPunkte = Math.max(0.01, ...zeilen.map((z) => Math.abs(z.punkte)));
  const netto = quellenNetto(quellen);
  return (
    <div className="zq" data-testid={testId}>
      <p className="zq-kopf" title="Prozent = Anteil an allen Zuwächsen. Abbau ist negativ und zählt nicht in die Prozent. Gerechnet ab dem nächsten Spieltag mit dem aktuellen Plan.">
        Bis Saisonende (Prognose): <b className="zq-t">{vz(netto, 1)}</b> Attributpunkte netto
      </p>
      {zeilen.length === 0 ? (
        <p className="zq-leer">Bis Saisonende ist keine Veränderung zu erwarten.</p>
      ) : (
        <ul className="zq-liste">
          {zeilen.map((z) => (
            <li key={z.id} className={z.punkte >= 0 ? "is-plus" : "is-minus"} data-bc-tip={z.erklaerung} title={z.erklaerung}>
              <span className="zq-name">{z.label}</span>
              <span className="zq-bahn" aria-hidden="true">
                <i style={{ width: `${Math.max(2, (Math.abs(z.punkte) / maxPunkte) * 100)}%` }} />
              </span>
              <b className="zq-t zq-pkt">{vz(z.punkte, stellenFuer(z.punkte))}</b>
              <span className="zq-t zq-pro">{z.prozent != null ? `${zahl(z.prozent, 0)} %` : ""}</span>
            </li>
          ))}
        </ul>
      )}
      {quellen.deckeVerlust >= 0.05 ? (
        <p className="zq-bremse" title="Die Obergrenze (Potenzial) der trainierten Attribute hat das Training gebremst. Dieser Wert ist nicht in der Summe.">
          Potenzial-Bremse: ohne sie etwa {zahl(quellen.deckeVerlust, 1)} Punkte mehr.
        </p>
      ) : null}
    </div>
  );
}
