"use client";

import { SkalaSchild, WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";

/**
 * HOVER-KARTE DER KENNZAHL-KACHELN (Chris 18.12.): die Spieler des Teams mit dem Wert, absteigend sortiert. Die Kacheln selbst stehen
 * seit 22.12. im Regieband (`KennzahlKachel`), für Zeile 1 und die Seiten-Kennzahlen in Zeile 2 dieselbe.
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
  /** V3: Name, Ursache und Restdauer als Hover-Text. */
  verletztText?: string;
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
            {z.verletzt ? <span title={z.verletztText}> · verletzt</span> : null}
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
