import { wareneinkaufBrutto } from "./belegquote";
import { UST_IN_BRUTTO } from "./regime";

/**
 * Abgleich Wareneinkauf: EÜR gegen die Wareneingänge in LEC (Chris 15.12.2026, Thread „Wareneinkauf mit Lexware monatlich abgleichen“).
 *
 * Lexware hat im Tarif keine Schnittstelle. Chris trägt den Wareneinkauf der EÜR je Monat von Hand ein (EuerMonat, Forecast-Seite);
 * die Einkaufsseite kennt sonst nur LEC. Die Töpfe kommen deshalb aus LEC:
 * - Topf 19 % laut EÜR = Belege mit ausgewiesener USt, die in LEC als Beleg „Händlerkarten“ oder „Display“ stehen (TaxVoucher).
 * - Topf § 25a laut EÜR = EÜR-Wareneinkauf (brutto) minus diese Belege.
 * - LEC-Zugänge je Topf = Lose (StockLot) des Monats, Wert = Menge × EK (reiner Warenwert); Einkäufe ohne Los haben keinen Topf.
 *
 * Einkaufsversand (Chris 31.12.2026, Thread „Einkaufsversand aus der EÜR einrechnen“): Der Artikelwert in LEC ist ohne Versand, die EÜR
 * enthält, was wirklich geflossen ist, Versand der Cardmarket-Privatkäufe eingeschlossen. Der Rest „§ 25a laut EÜR − Warenwert der
 * § 25a-Zugänge“ ist deshalb (bis auf Monatsverschiebungen) der Versand der Privatkäufe und gehört in den § 25a-Einkauf. Vor dem
 * Monatsabschluss steht für den laufenden Monat eine Schätzung (Warenwert × bisherige Versandquote), am 1. des Folgemonats ersetzt sie der
 * echte Abgleich. Startwert: im Vorjahr bezahlte, erst im Jahr eingegangene Privatkäufe (von Hand, zählen wie EÜR des Januars).
 * Der frühere Versand-Durchschnitt je Stück (Purchase.buyShipping) ist nur eine Kalkulationsannahme und zählt hier nicht mit.
 *
 * Regel (vorsichtig, „lieber zu viel Steuer als zu wenig“): Als § 25a-Einkauf anrechenbar ist im Jahr bis zum letzten Monat mit EÜR-Wert
 * höchstens der kleinere Wert aus „§ 25a laut EÜR“ und „§ 25a laut LEC“, jeweils seit Januar aufsummiert (Monatsverschiebungen zwischen
 * Bezahlung und Zugang in LEC gleichen sich so aus). Ein Überhang in der EÜR (in LEC nicht gebucht) zählt erst, wenn er in LEC als
 * § 25a-Zugang nachgetragen ist; ein Überhang in LEC (ohne EÜR-Beleg) zählt nie. Nur Anzeige, die Steuerrechnung bleibt unverändert,
 * bis Chris die Regel freigibt. Keine Steuerberatung.
 */

export const ABGLEICH_TOLERANZ = 1;
/** Normaler Rest je Einkaufsbestellung (Einkaufsversand, von Chris am 02.01.2027 bestätigt: rund 1,60 €). */
export const VERSAND_JE_EINKAUF = 1.6;
/** Puffer über dem normalen Versand, bevor LEC eine fehlende Rechnung meldet (Monatsverschiebungen, Rundung). */
export const RECHNUNG_PUFFER = 5;

/**
 * Möglicherweise fehlende Display- oder Händlerrechnung: der Teil des EÜR-Rests (§ 25a laut EÜR minus § 25a laut LEC), den der normale
 * Einkaufsversand (1,60 € je Einkauf) nicht erklärt. `einkaeufe` zählt Einkaufspositionen, das sind mindestens so viele wie Bestellungen, der erlaubte
 * Versand ist also eher zu hoch als zu niedrig (lieber kein Fehlalarm). Bis zum Puffer 0.
 */
export function fehlendeRechnung(rest: number, einkaeufe: number): number {
  const offen = rest - VERSAND_JE_EINKAUF * Math.max(0, einkaeufe);
  return offen > RECHNUNG_PUFFER ? r2(offen) : 0;
}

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
  /** Versand-Durchschnitt, den LEC bisher je Stück auf die § 25a-Zugänge schätzt (nur Vergleich). */
  versandSchaetzung?: number;
  /** Einkaufspositionen des Monats (für den normalen Versand-Rest). */
  einkaeufe?: number;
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
  /** Monat ohne EÜR-Wert (nach dem letzten Abschluss): geschätzter Versand = Warenwert § 25a × bisherige Versandquote. */
  versandForecast: number | null;
  /** Möglicherweise fehlende Display-/Händlerrechnung in diesem Monat (Rest über dem normalen Versand), null ohne EÜR-Wert. */
  rechnungFehlt: number | null;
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
  /** Startwert: im Vorjahr bezahlt, im Jahr eingegangen (zählt ab dem ersten EÜR-Monat in `euer25a` mit). */
  vorjahrBezahlt: number;
  /** Versand und Nebenkosten der Privatkäufe laut EÜR (= `fehltInLec`, bis auf Monatsverschiebungen). */
  versand: number;
  /** Versand im Verhältnis zum Warenwert der § 25a-Zugänge (0,35 = 35 % Aufschlag), null ohne Zugänge. */
  versandQuote: number | null;
  /** § 25a-Einkauf mit Versand nach Chris' Regel: was laut EÜR ohne USt-Beleg geflossen ist. */
  anrechenbarMitVersand: number;
  /** So viel weniger USt (19/119), wenn der Versand in den § 25a-Einkauf zählt. */
  versandSteuer: number;
  /** Geschätzter Versand der Monate nach dem letzten EÜR-Wert. */
  versandForecast: number;
  /** Bisheriger Versand-Durchschnitt aus LEC für dieselben Monate (Vergleich). */
  versandSchaetzungLec: number;
  /** Möglicherweise fehlende Display-/Händlerrechnung seit Januar (Rest über dem normalen Versand der Einkäufe). */
  rechnungFehlt: number;
}

export function abgleichMonat(i: AbgleichMonatInput): AbgleichMonat {
  if (i.euer === null) return { ...i, euerBrutto: null, euer25a: null, diffGesamt: null, diff25a: null, ok: null, versandForecast: null, rechnungFehlt: null };
  const euerBrutto = r2(wareneinkaufBrutto(i.month, i.euer, i.belege19));
  const euer25a = r2(Math.max(0, euerBrutto - i.belege19));
  const diffGesamt = r2(euerBrutto - (i.lec25a + i.lec19 + i.lecOhneTopf));
  const diff25a = r2(euer25a - i.lec25a);
  return { ...i, euerBrutto, euer25a, diffGesamt, diff25a, ok: Math.abs(diffGesamt) <= ABGLEICH_TOLERANZ && Math.abs(diff25a) <= ABGLEICH_TOLERANZ, versandForecast: null, rechnungFehlt: fehlendeRechnung(diff25a, i.einkaeufe ?? 0) };
}

/**
 * Jahr bis zum letzten Monat mit EÜR-Wert; Monate danach stehen in der Liste, zählen aber nicht in die Summen (nur in den Versand-Forecast).
 * `vorjahrBezahlt`: im Vorjahr bezahlte, erst in diesem Jahr eingegangene Privatkäufe (zählen wie EÜR-§ 25a, ab dem ersten Abschluss).
 */
export function abgleichJahr(input: AbgleichMonatInput[], vorjahrBezahlt = 0): AbgleichJahr {
  const monate = [...input].sort((a, b) => a.month.localeCompare(b.month)).map(abgleichMonat);
  const mitEuer = monate.filter((m) => m.euer !== null);
  const bis = mitEuer.length > 0 ? mitEuer[mitEuer.length - 1].month : null;
  const bisher = bis === null ? [] : monate.filter((m) => m.month <= bis);
  const vj = bis === null ? 0 : r2(Math.max(0, vorjahrBezahlt));
  const euer25a = r2(bisher.reduce((s, m) => s + (m.euer25a ?? 0), 0) + vj);
  const lec25a = r2(bisher.reduce((s, m) => s + m.lec25a, 0));
  const anrechenbar = r2(Math.max(0, Math.min(euer25a, lec25a)));
  const fehltInLec = r2(Math.max(0, euer25a - lec25a));
  const ohneEuer = r2(Math.max(0, lec25a - euer25a));
  const versandQuote = lec25a > 0 ? fehltInLec / lec25a : null;
  let versandForecast = 0;
  for (const m of monate) {
    if (bis !== null && m.month <= bis) continue;
    if (versandQuote === null) continue;
    m.versandForecast = r2(m.lec25a * versandQuote);
    versandForecast += m.versandForecast;
  }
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
    vorjahrBezahlt: r2(Math.max(0, vorjahrBezahlt)),
    versand: fehltInLec,
    versandQuote: versandQuote === null ? null : Math.round(versandQuote * 1000) / 1000,
    anrechenbarMitVersand: euer25a,
    versandSteuer: r2(fehltInLec * UST_IN_BRUTTO),
    versandForecast: r2(versandForecast),
    versandSchaetzungLec: r2(bisher.reduce((s, m) => s + (m.versandSchaetzung ?? 0), 0)),
    rechnungFehlt: fehlendeRechnung(fehltInLec, bisher.reduce((s, m) => s + (m.einkaeufe ?? 0), 0)),
  };
}
