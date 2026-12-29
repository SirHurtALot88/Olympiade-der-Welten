"use client";

import type { ReactNode } from "react";

import { addiereQuellen, quellenNetto, quellenZeilenSaison, leereQuellen, type ZuwachsQuellen } from "@/lib/training/zuwachs-quellen";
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
 * „Woher kommt der Zuwachs“ (Chris, 21.12.): Anteile an den Attributpunkten der ganzen Saison, nach Einsätzen in Disziplinen, Training selbst,
 * Einrichtung, Anlage, Entfaltung und Abbau. Der Balken ist geteilt: schon gebucht = gefüllt, noch Prognose bis Saisonende = schraffiert und umrandet.
 * Ohne `gebucht` zeigt er nur die Prognose. Zeigt nur, was `prognostiziereSaisonEntwicklung` und der Trainingsverlauf liefern; ändert keine Wertung.
 */
export function ZuwachsQuellenBlock({
  quellen,
  gebucht = null,
  testId = "zuwachs-quellen",
  zusatz = null,
}: {
  /** Eigene Zeile unter den Faktoren (z. B. „Moral im Training“); ohne Inhalt sieht der Block aus wie bisher. */
  zusatz?: ReactNode;
  quellen: ZuwachsQuellen | null;
  gebucht?: ZuwachsQuellen | null;
  testId?: string;
}) {
  if (!quellen) {
    return (
      <div className="zq" data-testid={testId}>
        <p className="zq-leer">Kein Ziel und keine Prognose für diesen Spieler.</p>
      </div>
    );
  }
  const bisher = gebucht ?? leereQuellen();
  const zeilen = quellenZeilenSaison(bisher, quellen);
  const stellenFuer = (punkte: number) => (Math.abs(punkte) < 0.1 && punkte !== 0 ? 2 : 1);
  const maxPunkte = Math.max(0.01, ...zeilen.map((z) => Math.abs(z.punkte)));
  const nettoGebucht = quellenNetto(bisher);
  const nettoPrognose = quellenNetto(quellen);
  const netto = quellenNetto(addiereQuellen(bisher, quellen));
  return (
    <div className="zq" data-testid={testId}>
      <p
        className="zq-kopf"
        title="Prozent = Anteil an allen Zuwächsen. Abbau ist negativ und zählt nicht in die Prozent. Gebucht = Spieltage dieser Saison, die schon gewertet sind; die Aufteilung des Trainings darin nutzt die heutigen Faktoren. Prognose = ab dem nächsten Spieltag mit dem aktuellen Plan."
      >
        Saison: <b className="zq-t">{vz(netto, 1)}</b> Attributpunkte netto
        {gebucht ? (
          <span className="zq-teile">
            {" "}
            (gebucht <b className="zq-t">{vz(nettoGebucht, 1)}</b>, Prognose <b className="zq-t">{vz(nettoPrognose, 1)}</b>)
          </span>
        ) : null}
      </p>
      {quellen.formel ? (
        <p className="zq-kopf" data-testid={`${testId}-faktoren`} title="Zuwachs = (Training + Leistung + Grundentwicklung) × Alter × Lerntempo × Potenzial. Die Faktoren stecken schon in den Zeilen.">
          Alter <b className="zq-t">×{zahl(quellen.formel.alter / (quellen.formel.lerntempo || 1), 2)}</b> · Lerntempo <b className="zq-t">×{zahl(quellen.formel.lerntempo ?? 1, 2)}</b> · Potenzial{" "}
          <b className="zq-t">×{zahl(quellen.formel.potenzial, 2)}</b>
          {(quellen.formel.ansehen ?? 1) > 1.0005 ? <> · Liga-Ansehen <b className="zq-t">×{zahl(quellen.formel.ansehen!, 2)}</b></> : null}
        </p>
      ) : null}
      {zusatz}
      {zeilen.length === 0 ? (
        <p className="zq-leer">Bis Saisonende ist keine Veränderung zu erwarten.</p>
      ) : (
        <ul className="zq-liste">
          {zeilen.map((z) => {
            const g = Math.abs(z.gebucht) / maxPunkte * 100;
            const p = Math.abs(z.prognose) / maxPunkte * 100;
            const klein = (breite: number, wert: number) => (Math.abs(wert) < 0.005 ? 0 : Math.max(1.5, breite));
            return (
              <li key={z.id} className={z.punkte >= 0 ? "is-plus" : "is-minus"} data-bc-tip={`${z.erklaerung}${gebucht ? ` Gebucht ${vz(z.gebucht, 2)}, Prognose ${vz(z.prognose, 2)}.` : ""}`} title={z.erklaerung}>
                <span className="zq-name">{z.label}</span>
                <span className="zq-bahn" aria-hidden="true">
                  <i className="zq-g" style={{ width: `${klein(g, z.gebucht)}%` }} />
                  <i className="zq-p" style={{ left: `${klein(g, z.gebucht)}%`, width: `${klein(p, z.prognose)}%` }} />
                </span>
                <b className="zq-t zq-pkt">{vz(z.punkte, stellenFuer(z.punkte))}</b>
                <span className="zq-t zq-pro">{z.prozent != null ? `${zahl(z.prozent, 0)} %` : ""}</span>
              </li>
            );
          })}
        </ul>
      )}
      {gebucht ? (
        <p className="zq-legende" aria-hidden="true">
          <span><i className="zq-lg" /> gebucht</span>
          <span><i className="zq-lp" /> Prognose bis Saisonende</span>
        </p>
      ) : null}
      {quellen.formel ? (
        // Wachstumsformel: die Potenzialbremse liegt auf dem ganzen Zuwachs; ohne sie waere jede positive Zeile um den Kehrwert groesser.
        quellen.formel.potenzial < 0.995 ? (
          <p className="zq-bremse" title="Je näher er an seinem Potenzial ist, desto weniger kommt von Training, Leistung und Grundentwicklung an.">
            {quellen.formel.potenzial >= 0.1
              ? `Potenzial-Bremse: ohne sie etwa ${zahl(zeilen.reduce((s, z) => s + Math.max(0, z.punkte), 0) * (1 / quellen.formel.potenzial - 1), 0)} Punkte mehr.`
              : "Potenzial-Bremse: Er ist an seinem Potenzial und wächst kaum noch."}
          </p>
        ) : null
      ) : quellen.deckeVerlust >= 0.05 ? (
        <p className="zq-bremse" title="Die Obergrenze (Potenzial) der trainierten Attribute hat das Training gebremst. Dieser Wert ist nicht in der Summe.">
          Potenzial-Bremse: ohne sie etwa {zahl(quellen.deckeVerlust, 1)} Punkte mehr.
        </p>
      ) : null}
    </div>
  );
}
