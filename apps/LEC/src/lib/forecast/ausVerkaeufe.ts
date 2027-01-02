/**
 * Verbindung Tabelle „eBay Verkäufe“ → Forecast (Chris 02.01.2027), standardmäßig AUS.
 * Ist der Schalter an, rechnet der Forecast für abgeschlossene Monate OHNE echte EÜR mit den Werten der Tabelle als „vorläufig“.
 * Die echte EÜR hat immer Vorrang, der laufende Monat wird nie eingespeist.
 * Zuordnung: B Umsatz → Umsatz, P + Q → Wareneinkauf, C → Gebühren, R + S + T → Betriebskosten. Werte brutto wie eingetragen (die Zahllast rechnet der Forecast selbst).
 */
import { rechne, type VerkaufTabelle } from "../verkaeufe/tabelle";
import type { EuerMonat } from "./model";

export const SCHALTER_KEY = "forecastAusVerkaeufe";

const z0 = (v: string | null) => rechne(v) ?? 0;
const r2 = (v: number) => Math.round(v * 100) / 100;

export type AbgeleiteterMonat = EuerMonat & { notiz: string | null };

/** Abgeschlossene Monate (vor dem laufenden) mit eingetragenem Umsatz, als vorläufige EÜR-Monate. `heute` = Berliner Tag. */
export function euerAusTabelle(t: VerkaufTabelle, heute: string): AbgeleiteterMonat[] {
  return t.zeilen.flatMap((z) => {
    const umsatz = rechne(z.b);
    if (z.monat >= heute.slice(0, 7) || umsatz === null || umsatz === 0) return [];
    return [{ jahr: Number(z.monat.slice(0, 4)), monat: Number(z.monat.slice(5, 7)) - 1, umsatz: r2(umsatz), wareneinkauf: r2(z0(z.p) + z0(z.q)), gebuehren: r2(z0(z.c)), betriebskosten: r2(z0(z.r) + z0(z.s) + z0(z.t)), status: "vorlaeufig", notiz: "aus eBay Verkäufe" }];
  });
}

/** Echte EÜR-Monate bleiben, nur fehlende Monate kommen aus der Tabelle dazu. */
export function ergaenzeEuer<T extends EuerMonat>(echt: T[], aus: AbgeleiteterMonat[]): (T | AbgeleiteterMonat)[] {
  const vorhanden = new Set(echt.map((e) => `${e.jahr}-${e.monat}`));
  return [...echt, ...aus.filter((e) => !vorhanden.has(`${e.jahr}-${e.monat}`))].sort((a, b) => a.jahr - b.jahr || a.monat - b.monat);
}

export interface MonatsVergleich {
  jahr: number;
  monat: number;
  euer: { umsatz: number; wareneinkauf: number; gebuehren: number; betriebskosten: number };
  tabelle: { umsatz: number; wareneinkauf: number; gebuehren: number; betriebskosten: number };
}

/** Monate, in denen es echte EÜR und Tabelle gibt: so sieht man, wie gut die Zuordnung trifft. */
export function vergleicheMitEuer(echt: EuerMonat[], aus: AbgeleiteterMonat[]): MonatsVergleich[] {
  return aus.flatMap((a) => {
    const e = echt.find((x) => x.jahr === a.jahr && x.monat === a.monat);
    return e ? [{ jahr: a.jahr, monat: a.monat, euer: { umsatz: e.umsatz, wareneinkauf: e.wareneinkauf, gebuehren: e.gebuehren, betriebskosten: e.betriebskosten }, tabelle: { umsatz: a.umsatz, wareneinkauf: a.wareneinkauf, gebuehren: a.gebuehren, betriebskosten: a.betriebskosten } }] : [];
  });
}
