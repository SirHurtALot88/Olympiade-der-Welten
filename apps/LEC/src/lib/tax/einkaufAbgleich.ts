import { wareneinkaufBrutto } from "./belegquote";
import { UST_IN_BRUTTO } from "./regime";

/**
 * Abgleich Wareneinkauf: EÜR gegen die Wareneingänge in LEC (Chris 15.12.2026, Thread „Wareneinkauf mit Lexware monatlich abgleichen“).
 *
 * Lexware hat im Tarif keine Schnittstelle. Chris trägt den Wareneinkauf der EÜR je Monat von Hand ein (EuerMonat, Forecast-Seite);
 * die Einkaufsseite kennt sonst nur LEC. Die Töpfe kommen deshalb aus LEC:
 * - Topf 19 % laut EÜR = Belege mit ausgewiesener USt, die in LEC als Beleg „Händlerkarten“ oder „Display“ stehen (TaxVoucher).
 * - Topf § 25a laut EÜR = EÜR-Wareneinkauf (brutto) minus diese Belege.
 * - LEC-Zugänge je Topf = Lose (StockLot) des Monats, Wert = Menge × EK + Versand des Einkaufs; Einkäufe ohne Los haben keinen Topf.
 *
 * Regel (vorsichtig, „lieber zu viel Steuer als zu wenig“): Als § 25a-Einkauf anrechenbar ist im Jahr bis zum letzten Monat mit EÜR-Wert
 * höchstens der kleinere Wert aus „§ 25a laut EÜR“ und „§ 25a laut LEC“, jeweils seit Januar aufsummiert (Monatsverschiebungen zwischen
 * Bezahlung und Zugang in LEC gleichen sich so aus). Ein Überhang in der EÜR (in LEC nicht gebucht) zählt erst, wenn er in LEC als
 * § 25a-Zugang nachgetragen ist; ein Überhang in LEC (ohne EÜR-Beleg) zählt nie. Nur Anzeige, die Steuerrechnung bleibt unverändert,
 * bis Chris die Regel freigibt. Keine Steuerberatung.
 */

export const ABGLEICH_TOLERANZ = 1;

const r2 = (n: number) => Math.round(n * 100) / 100;

export interface AbgleichMonatInput {
  /** JJJJ-MM */
  month: string;
  /** Wareneinkauf laut EÜR wie eingetragen (bis 2026 brutto, ab 2027 netto); null = noch nicht eingetragen. */
  euer: number | null;
  /** Belege mit ausgewiesener USt (Händlerkarten, Display), brutto. */
  belege19: number;
  /** Wareneingänge in LEC je Topf, brutto. */
  lec25a: number;
  lec19: number;
  /** Einkäufe ohne Los (vor dem Stichtag oder noch nicht zugeordnet). */
  lecOhneTopf: number;
  /** Zugänge ohne bekannten EK (zählen mit 0). */
  ohneEk: number;
}

export interface AbgleichMonat extends AbgleichMonatInput {
  /** EÜR auf Brutto-Basis (ab 2027 netto + Vorsteuer der Belege), null ohne Eintrag. */
  euerBrutto: number | null;
  /** § 25a-Anteil laut EÜR (EÜR brutto minus USt-Belege), null ohne Eintrag. */
  euer25a: number | null;
  /** EÜR brutto minus alle LEC-Zugänge; positiv = in LEC fehlt etwas. */
  diffGesamt: number | null;
  /** § 25a laut EÜR minus § 25a laut LEC. */
  diff25a: number | null;
  ok: boolean | null;
}

export interface AbgleichJahr {
  monate: AbgleichMonat[];
  /** Letzter Monat mit EÜR-Wert (JJJJ-MM) oder null. */
  bis: string | null;
  euer25a: number;
  lec25a: number;
  /** Als § 25a-Einkauf anrechenbar (kleinerer der beiden Werte). */
  anrechenbar: number;
  /** In der EÜR, aber in LEC nicht als § 25a-Zugang: zählt erst nach dem Nachtragen. */
  fehltInLec: number;
  /** In LEC als § 25a gebucht, aber nicht in der EÜR: zählt nicht. */
  ohneEuer: number;
  /** Höchstens zu viel gezahlte Steuer, solange `fehltInLec` offen ist (19/119). */
  steuerHoechstensZuViel: number;
  /** Steuer, die ohne Abgleich zu wenig gezahlt worden wäre (19/119 von `ohneEuer`). */
  steuerVermiedenZuWenig: number;
}

export function abgleichMonat(i: AbgleichMonatInput): AbgleichMonat {
  if (i.euer === null) return { ...i, euerBrutto: null, euer25a: null, diffGesamt: null, diff25a: null, ok: null };
  const euerBrutto = r2(wareneinkaufBrutto(i.month, i.euer, i.belege19));
  const euer25a = r2(Math.max(0, euerBrutto - i.belege19));
  const diffGesamt = r2(euerBrutto - (i.lec25a + i.lec19 + i.lecOhneTopf));
  const diff25a = r2(euer25a - i.lec25a);
  return { ...i, euerBrutto, euer25a, diffGesamt, diff25a, ok: Math.abs(diffGesamt) <= ABGLEICH_TOLERANZ && Math.abs(diff25a) <= ABGLEICH_TOLERANZ };
}

/** Jahr bis zum letzten Monat mit EÜR-Wert; Monate danach stehen in der Liste, zählen aber nicht in die Summen. */
export function abgleichJahr(input: AbgleichMonatInput[]): AbgleichJahr {
  const monate = [...input].sort((a, b) => a.month.localeCompare(b.month)).map(abgleichMonat);
  const mitEuer = monate.filter((m) => m.euer !== null);
  const bis = mitEuer.length > 0 ? mitEuer[mitEuer.length - 1].month : null;
  const bisher = bis === null ? [] : monate.filter((m) => m.month <= bis);
  const euer25a = r2(bisher.reduce((s, m) => s + (m.euer25a ?? 0), 0));
  const lec25a = r2(bisher.reduce((s, m) => s + m.lec25a, 0));
  const anrechenbar = r2(Math.max(0, Math.min(euer25a, lec25a)));
  const fehltInLec = r2(Math.max(0, euer25a - lec25a));
  const ohneEuer = r2(Math.max(0, lec25a - euer25a));
  return {
    monate,
    bis,
    euer25a,
    lec25a,
    anrechenbar,
    fehltInLec,
    ohneEuer,
    steuerHoechstensZuViel: r2(fehltInLec * UST_IN_BRUTTO),
    steuerVermiedenZuWenig: r2(ohneEuer * UST_IN_BRUTTO),
  };
}
