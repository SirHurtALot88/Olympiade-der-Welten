/**
 * Wann die Umsatzsteuer tatsächlich abfließt (Chris, 05.12.2026, Paket P2).
 * Die Zahllast entsteht im Monat des Umsatzes (Ergebnisrechnung, `forecast/model.ts`); bezahlt wird sie erst zur Frist der Voranmeldung.
 * Reine Rechnung ohne Datenbank. Die Regel (vierteljährlich oder monatlich, mit oder ohne Dauerfristverlängerung) liegt im Forecast-Szenario.
 */
import { nextWorkday, quarterKey, quarterLabel } from "./quarter";
import { REGELBESTEUERUNG_AB } from "./regime";

export type UstModus = "quartal" | "monat";

export interface UstRegel {
  /** quartal: Voranmeldung je Quartal; monat: je Monat (das Finanzamt kann das im Gründungsjahr verlangen). */
  modus: UstModus;
  /** Dauerfristverlängerung: Fristen je einen Monat später. Bei monatlicher Voranmeldung mit Sondervorauszahlung (1/11 im Februar, mit dem Dezember verrechnet). */
  dfv: boolean;
}

/** Voreinstellung bis Chris entschieden hat: vierteljährlich, ohne Dauerfristverlängerung. */
export const STANDARD_UST_REGEL: UstRegel = { modus: "quartal", dfv: false };

export function cleanUstRegel(raw: unknown): UstRegel {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return { modus: r.modus === "monat" ? "monat" : "quartal", dfv: r.dfv === true };
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const pad = (n: number) => String(n).padStart(2, "0");

/** Zahlungsmonat zur Zahllast eines Entstehungsmonats (m = 0 für Januar). */
export function zahlungsMonat(y: number, m: number, regel: UstRegel): { y: number; m: number } {
  // Quartal: Monat nach dem Quartalsende; monatlich: Folgemonat.
  const lag = regel.modus === "quartal" ? 3 - (m % 3) : 1;
  const idx = y * 12 + m + lag + (regel.dfv ? 1 : 0);
  return { y: Math.floor(idx / 12), m: idx % 12 };
}

export interface UstLiquiditaet {
  /** Zahllast je Monat (entstanden), wie der Forecast sie rechnet. */
  entstanden: Record<number, number[]>;
  /** Gezahlte Umsatzsteuer je Monat (Abfluss; negativ = Erstattung). */
  zahlung: Record<number, number[]>;
  /** Noch offene Steuerschuld am Monatsende: seit Beginn entstanden minus gezahlt. */
  offen: Record<number, number[]>;
  /** Zahlungen, die erst nach dem letzten Forecast-Monat fällig sind (z. B. Q4 2028 im Januar 2029). */
  ueberhang: number;
}

/**
 * Zahlungen je Monat aus den Zahllasten je Monat. `zl`: Jahr → zwölf Monatswerte (Forecast `Row.Zl`).
 * Quartal: Summe der drei Monate im Fälligkeitsmonat (Q1 April, Q2 Juli, Q3 Oktober, Q4 Januar Folgejahr; mit Dauerfristverlängerung je einen Monat später).
 * Monatlich: Zahllast im Folgemonat (mit Dauerfristverlängerung im übernächsten). Mit Dauerfristverlängerung kommt die Sondervorauszahlung
 * (1/11 der Jahreszahllast, im Februar fällig) dazu und mindert die Zahlung für den Dezember.
 */
export function ustLiquiditaet(zl: Record<number, number[]>, regel: UstRegel): UstLiquiditaet {
  const years = Object.keys(zl).map(Number).sort((a, b) => a - b);
  const zahlung: Record<number, number[]> = {};
  const offen: Record<number, number[]> = {};
  for (const y of years) zahlung[y] = Array(12).fill(0);
  let ueberhang = 0;
  const book = (y: number, m: number, v: number) => {
    if (zahlung[y]) zahlung[y][m] += v;
    else if (y > years[years.length - 1]) ueberhang += v;
  };
  const svzModus = regel.modus === "monat" && regel.dfv;
  for (const y of years) {
    const svz = svzModus ? Math.max(0, zl[y].reduce((a, b) => a + b, 0)) / 11 : 0;
    if (svz) book(y, 1, svz);
    for (let m = 0; m < 12; m++) {
      const z = zl[y][m] - (m === 11 ? svz : 0);
      if (!z) continue;
      const t = zahlungsMonat(y, m, regel);
      book(t.y, t.m, z);
    }
  }
  let cum = 0;
  for (const y of years) {
    offen[y] = [];
    for (let m = 0; m < 12; m++) {
      // Sondervorauszahlung ist eine Anzahlung auf den Dezember: sie zählt als gezahlt, die Verrechnung steht im Dezember-Posten.
      cum += zl[y][m] - zahlung[y][m];
      offen[y].push(r2(Math.abs(cum) < 0.005 ? 0 : cum));
    }
    zahlung[y] = zahlung[y].map(r2);
  }
  return { entstanden: zl, zahlung, offen, ueberhang: r2(ueberhang) };
}

/**
 * Die EINE Rechnung vom Forecast-Modell zur Liquidität: Zahllast je Monat (`Row.Zl`) für 2026 bis 2028 in `ustLiquiditaet`.
 * Steuer-Reiter, Morgenbericht (`loadZahlplan`) und Forecast-Reiter nutzen genau diese Funktion.
 */
export function liquiditaetAusModell(rows: { 2026: { Zl: number }[]; 2027: { Zl: number }[]; 2028: { Zl: number }[] }, regel: UstRegel): UstLiquiditaet {
  return ustLiquiditaet({ 2026: rows[2026].map((r) => r.Zl), 2027: rows[2027].map((r) => r.Zl), 2028: rows[2028].map((r) => r.Zl) }, regel);
}

export interface ZahlplanEintrag {
  /** Quartal ("2027-Q1") oder Monat ("2027-M01") der Voranmeldung (Entstehung). */
  key: string;
  label: string;
  /** Fälligkeitstag (Werktag). */
  due: string;
  betrag: number;
  /** Woher der Betrag kommt: gebuchte Ist-Werte (Zeitraum vorbei), Hochrechnung (laufendes Quartal) oder Forecast-Schätzung. */
  quelle?: "ist" | "hochrechnung" | "forecast";
}

const MONTH_NAMES = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

/**
 * Nächste Zahlungstermine ab einem Tag (Fälligkeit, Betrag). Quartal: je Voranmeldung ein Termin. Monatlich: je Monat; mit Dauerfristverlängerung
 * kommt im Februar die Sondervorauszahlung dazu (steht im Betrag und in der Beschriftung). Beträge aus `ustLiquiditaet`.
 */
export function zahlplanAb(today: string, liq: UstLiquiditaet, regel: UstRegel, n = 4): ZahlplanEintrag[] {
  const out: ZahlplanEintrag[] = [];
  const years = Object.keys(liq.zahlung).map(Number).sort((a, b) => a - b);
  const off = regel.dfv ? 1 : 0;
  for (const y of years) {
    for (let m = 0; m < 12; m++) {
      const due = nextWorkday(`${y}-${pad(m + 1)}-10`);
      if (due < today) continue;
      // Entstehungsmonat, dessen Voranmeldung in diesem Monat fällig ist (Quartal: das Quartalsende, monatlich: der Vormonat).
      const e = y * 12 + m - 1 - off;
      if (e < Number(REGELBESTEUERUNG_AB.slice(0, 4)) * 12) continue; // vor der Regelbesteuerung gibt es nichts zu zahlen
      const ey = Math.floor(e / 12);
      const em = ((e % 12) + 12) % 12;
      if (regel.modus === "quartal") {
        if (em % 3 !== 2) continue;
        const id = { year: ey, q: Math.floor(em / 3) + 1 };
        out.push({ key: quarterKey(id), label: `Voranmeldung ${quarterLabel(id)}`, due, betrag: liq.zahlung[y][m] });
      } else {
        const sv = regel.dfv && m === 1 ? " mit Sondervorauszahlung" : "";
        out.push({ key: `${ey}-M${pad(em + 1)}`, label: `Voranmeldung ${MONTH_NAMES[em]} ${ey}${sv}`, due, betrag: liq.zahlung[y][m] });
      }
      if (out.length >= n) return out;
    }
  }
  return out;
}
