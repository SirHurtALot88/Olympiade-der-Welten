/** Gegenüberstellung Tabelle „eBay Verkäufe“ und EÜR je Monat (nur Anzeige). Monate ohne EÜR-Daten gelten als „fehlt“, nie als 0. */
import { berechneZeile, rechne, type UstQuoten, type VerkaufTabelle } from "./tabelle";

export interface EurMonat {
  monat: string;
  umsatz: number;
  wareneinkauf: number;
  gebuehren: number;
  betriebskosten: number;
  status: string;
}

export interface VergleichZeile {
  monat: string;
  tabelleUmsatz: number | null;
  tabelleGewinn: number | null;
  eurUmsatz: number | null;
  /** EÜR-Ergebnis vor Umsatzsteuer: Umsatz − Wareneinkauf − Gebühren − Betriebskosten */
  eurErgebnis: number | null;
  privat: number | null;
  vorlaeufig: boolean;
}

export function vergleichZeilen(t: VerkaufTabelle, euer: EurMonat[], privat: Record<string, number>, privatAb: string, heute: string, quoten?: UstQuoten, anzahl = 24): VergleichZeile[] {
  const eu = new Map(euer.map((e) => [e.monat, e]));
  const monate = [...new Set([...t.zeilen.map((z) => z.monat), ...euer.map((e) => e.monat)])].filter((m) => m < heute.slice(0, 7)).sort();
  return monate.slice(-anzahl).map((monat) => {
    const i = t.zeilen.findIndex((z) => z.monat === monat);
    const z = i >= 0 ? t.zeilen[i] : null;
    const e = eu.get(monat) ?? null;
    const b = z ? rechne(z.b) : null;
    return {
      monat,
      tabelleUmsatz: b === null || b === 0 ? null : b,
      tabelleGewinn: z && b ? berechneZeile(z, i > 0 ? t.zeilen[i - 1] : null, heute, quoten).u : null,
      eurUmsatz: e ? e.umsatz : null,
      eurErgebnis: e ? e.umsatz - e.wareneinkauf - e.gebuehren - e.betriebskosten : null,
      privat: monat >= privatAb ? (privat[monat] ?? 0) : null,
      vorlaeufig: e?.status === "vorlaeufig",
    };
  });
}

export interface JahresVergleich {
  jahr: string;
  /** Nur Monate, in denen Tabelle UND EÜR Werte haben */
  monate: number;
  tabelleUmsatz: number;
  eurUmsatz: number;
  tabelleGewinn: number;
  eurErgebnis: number;
  privat: number;
}

export function jahresVergleiche(z: VergleichZeile[]): JahresVergleich[] {
  const map = new Map<string, JahresVergleich>();
  for (const r of z) {
    if (r.tabelleUmsatz === null || r.eurUmsatz === null) continue;
    const j = r.monat.slice(0, 4);
    const s = map.get(j) ?? { jahr: j, monate: 0, tabelleUmsatz: 0, eurUmsatz: 0, tabelleGewinn: 0, eurErgebnis: 0, privat: 0 };
    s.monate += 1;
    s.tabelleUmsatz += r.tabelleUmsatz;
    s.eurUmsatz += r.eurUmsatz;
    s.tabelleGewinn += r.tabelleGewinn ?? 0;
    s.eurErgebnis += r.eurErgebnis ?? 0;
    s.privat += r.privat ?? 0;
    map.set(j, s);
  }
  return [...map.values()].sort((a, b) => b.jahr.localeCompare(a.jahr));
}
