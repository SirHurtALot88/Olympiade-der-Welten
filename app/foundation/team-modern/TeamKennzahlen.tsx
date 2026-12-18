"use client";

import type { ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { stufenFarbe, stufenKlasse, type StufenSchwellenSpalte } from "@/lib/foundation/stufen-farbe";

/**
 * KOPFKACHELN DER TEAM-SEITE (Chris 18.12.): Kaderstärke, Kaderwert und Gehälter sind Knöpfe. Klick springt zur Vergleichsseite
 * (Kaderstärke → Ranks, Spieler; Kaderwert und Gehälter → Alle Teams, passend sortiert), Hover zeigt die Spieler des Teams
 * mit dem Wert, absteigend sortiert. Die Kachel selbst hat einen `clip-path` (Schrägkanten), darum hängt die Karte als
 * `HoverKarte` an der Seitenwurzel und wird nie abgeschnitten.
 */

export type KennzahlZeile = {
  id: string;
  name: string;
  /** Sortier- und Balkenwert; `null` = nicht sichtbar (Nebel), landet unten. */
  wert: number | null;
  /** Gezeigte Zahl (schon formatiert). */
  text: string;
  verletzt?: boolean;
};

export type KennzahlKarte = {
  titel: string;
  /** Summe bzw. Kennzahl rechts im Kopf. */
  summe?: string;
  zeilen: KennzahlZeile[];
  /** Stufenfarbe nach Liga-Schwellen (Rang-Skala 10/20/40/20/10); ohne Schwellen neutral. */
  schwellen?: StufenSchwellenSpalte | null;
  /** Erklärzeile unten (z. B. Nebel). */
  fuss?: string;
};

export function ListenKarte({ karte }: { karte: KennzahlKarte }) {
  const sortiert = [...karte.zeilen].sort((a, b) => (b.wert ?? -Infinity) - (a.wert ?? -Infinity) || a.name.localeCompare(b.name, "de"));
  const max = Math.max(0, ...sortiert.map((z) => z.wert ?? 0));
  return (
    <>
      <div className="bc-hk__kopf">
        <b>{karte.titel}</b>
        {sortiert.length > 0 ? <span>{sortiert.length} Spieler</span> : <span />}
        {karte.summe ? <span className="bc-t">{karte.summe}</span> : null}
      </div>
      {sortiert.map((z, i) => {
        const klasse = z.wert != null && karte.schwellen ? stufenKlasse(stufenFarbe(z.wert, karte.schwellen)) : "";
        return (
          <div key={z.id} className={`bc-hk__zeile${z.verletzt ? " is-verletzt" : ""}${klasse ? ` ${klasse}` : ""}`}>
            <span className="bc-t">{i + 1}</span>
            <span>
              {z.name}
              {z.verletzt ? " · verletzt" : ""}
            </span>
            <span className="bc-hk__balken">
              <i style={{ width: `${max > 0 && z.wert != null ? Math.max(3, (z.wert / max) * 100) : 0}%` }} />
            </span>
            <span className="bc-t">{z.text}</span>
          </div>
        );
      })}
      {karte.fuss ? <div className="bc-hk__klein">{karte.fuss}</div> : null}
    </>
  );
}

export function Kennzahl({
  label,
  gross,
  klein,
  titel,
  karte,
  onKlick,
  testId,
}: {
  label: string;
  gross: ReactNode;
  klein: ReactNode;
  /** Kurzer Text für Screenreader und als Fallback, wenn keine Karte da ist. */
  titel: string;
  karte: KennzahlKarte | null;
  onKlick?: () => void;
  testId: string;
}) {
  return (
    <HoverKarte<HTMLButtonElement> inhalt={karte ? <ListenKarte karte={karte} /> : null} ausrichtung="links">
      {(p) => (
        <button type="button" className="tsm-kpi" {...p} onClick={onKlick} aria-label={titel} data-testid={testId}>
          <small>{label}</small>
          <strong className="bc-t">{gross}</strong>
          <span className="bc-t">{klein}</span>
        </button>
      )}
    </HoverKarte>
  );
}
