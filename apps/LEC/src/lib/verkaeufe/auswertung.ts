/** Auswertung der Monatstabelle für Kennzahlen, Grafiken und Jahressummen. Reine Rechnung. */
import { berechneZeile, rechne, type UstQuoten, type VerkaufTabelle } from "./tabelle";

export interface MonatsWert {
  monat: string;
  umsatz: number;
  netto: number;
  gewinn: number;
  einkauf: number;
}

export interface Summe {
  umsatz: number;
  kosten: number;
  netto: number;
  gewinn: number;
  /** EK eBay, Cardmarket, Briefmarken, Fixkosten, Sonstiges */
  p: number;
  q: number;
  r: number;
  s: number;
  t: number;
}

const z0 = (v: string | null) => rechne(v) ?? 0;

/** Abgeschlossene Monate (vor dem laufenden) mit Umsatz; der laufende Monat wäre nur halb und verzerrt Grafiken und Vergleiche. */
export function monatsWerte(t: VerkaufTabelle, heute: string, quoten?: UstQuoten): MonatsWert[] {
  return t.zeilen.flatMap((z, i) => {
    if (z.monat >= heute.slice(0, 7) || rechne(z.b) === null) return [];
    const r = berechneZeile(z, i > 0 ? t.zeilen[i - 1] : null, heute, quoten);
    return [{ monat: z.monat, umsatz: z0(z.b), netto: r.e, gewinn: r.u, einkauf: z0(z.q) }];
  });
}

export function jahresSumme(t: VerkaufTabelle, jahr: string, heute: string, quoten?: UstQuoten): Summe {
  const s: Summe = { umsatz: 0, kosten: 0, netto: 0, gewinn: 0, p: 0, q: 0, r: 0, s: 0, t: 0 };
  t.zeilen.forEach((z, i) => {
    if (!z.monat.startsWith(jahr)) return;
    const r = berechneZeile(z, i > 0 ? t.zeilen[i - 1] : null, heute, quoten);
    s.umsatz += z0(z.b);
    s.kosten += z0(z.c);
    s.netto += r.e;
    s.gewinn += r.u;
    s.p += z0(z.p);
    s.q += z0(z.q);
    s.r += z0(z.r);
    s.s += z0(z.s);
    s.t += z0(z.t);
  });
  return s;
}

export interface Vergleich {
  aktuell: number;
  /** null ohne volle 12 Vormonate zum Vergleich */
  vorher: number | null;
}

/** Letzte 12 abgeschlossene Monate gegen die 12 davor. */
export function zwoelfMonate(werte: MonatsWert[], f: (w: MonatsWert) => number): Vergleich {
  const summe = (a: MonatsWert[]) => a.reduce((s, w) => s + f(w), 0);
  const davor = werte.slice(-24, -12);
  return { aktuell: summe(werte.slice(-12)), vorher: davor.length === 12 ? summe(davor) : null };
}

/** Summe über ALLE Monate der Tabelle, so wie die Jahreszeilen (Jahr für Jahr addiert ergibt dieselbe Zahl). */
export function gesamtSumme(t: VerkaufTabelle, heute: string, quoten?: UstQuoten): Summe {
  const s: Summe = { umsatz: 0, kosten: 0, netto: 0, gewinn: 0, p: 0, q: 0, r: 0, s: 0, t: 0 };
  for (const j of new Set(t.zeilen.map((z) => z.monat.slice(0, 4)))) {
    const x = jahresSumme(t, j, heute, quoten);
    for (const k of Object.keys(s) as (keyof Summe)[]) s[k] += x[k];
  }
  return s;
}
