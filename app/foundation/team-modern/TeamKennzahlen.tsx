"use client";

import type { ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { SkalaSchild, WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";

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
  /** Wert für die Stufenfarbe, wenn er vom Balkenwert abweicht (Gehalt: C je OVR-Punkt, Balken = Gehalt). */
  stufenWert?: number | null;
  /** Gezeigte Zahl (schon formatiert). */
  text: string;
  verletzt?: boolean;
};

export type KennzahlKarte = {
  titel: string;
  /** Summe bzw. Kennzahl rechts im Kopf. */
  summe?: string;
  zeilen: KennzahlZeile[];
  /** Vergleichsfeld „Liga“ (beste sechs je Kader der eigenen Liga, `ligaFeldJeKader`); ohne Feld neutral, nichts erfunden. */
  feld?: ReadonlyArray<number> | null;
  /** Kosten-Skala: kleiner Wert ist gut (Rang 1 = günstigster). */
  wenigerIstBesser?: boolean;
  /** Name der Liga im Schild und in der Hover-Karte, zum Beispiel „Liga 1“. */
  feldName?: string;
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
        {karte.feld ? <SkalaSchild skala="liga" name={karte.feldName} /> : null}
      </div>
      {sortiert.map((z, i) => (
        <div key={z.id} className={`bc-hk__zeile${z.verletzt ? " is-verletzt" : ""}`}>
          <span className="bc-t">{i + 1}</span>
          <span>
            {z.name}
            {z.verletzt ? " · verletzt" : ""}
          </span>
          {karte.feld ? (
            <WertBalken wert={z.stufenWert ?? z.wert} laenge={z.wert} max={max} skala="liga" feld={karte.feld} feldName={karte.feldName} wenigerIstBesser={karte.wenigerIstBesser} />
          ) : (
            <span className="bc-hk__balken">
              <i style={{ width: `${max > 0 && z.wert != null ? Math.max(3, (z.wert / max) * 100) : 0}%` }} />
            </span>
          )}
          {karte.feld ? <WertKaestchen wert={z.stufenWert ?? z.wert} skala="liga" feld={karte.feld} feldName={karte.feldName} text={z.text} wenigerIstBesser={karte.wenigerIstBesser} /> : <span className="bc-t">{z.text}</span>}
        </div>
      ))}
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
