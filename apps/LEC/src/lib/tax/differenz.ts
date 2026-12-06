import { hochgerechneteZahllast, quarterMonths, type QuarterId, type QuarterTax } from "./quarter";
import { wareneinkaufBrutto } from "./belegquote";
import { REGEL_UST, UST_IN_BRUTTO } from "./regime";

const IN_GROSS = UST_IN_BRUTTO;

/**
 * Schattenrechnung Differenzbesteuerung (§ 25a UStG, Gesamtdifferenz), nur zur Anzeige im Steuer-Reiter (Hebel 3, Chris 05.12.2026).
 * Nichts wird gebucht, die echte Zahllast bleibt die Regelbesteuerung (quarter.ts). Zweck: Entscheidungshilfe zur Wiedervorlage 14.06.2027.
 *
 * Annahme: Die Verkäufe verteilen sich wie der Einkauf. Der Anteil q des Wareneinkaufs, der mit USt-Rechnung kommt (Händler, Displays),
 * ist nicht differenzbesteuerbar und bleibt regulär: Umsatz U × q mit 19/119 USt, Einkauf EK × q als Vorsteuer. Der Rest (1 − q), Ware von
 * Privat oder Kleinunternehmern, wird als Gesamtdifferenz besteuert: 19/119 × max(0, U × (1 − q) − EK × (1 − q)). Je Quartal als
 * Voranmeldungswert; die JAHRESZEILE verrechnet die Quartale (R8: § 25a Abs. 4 UStG ermittelt die Gesamtdifferenz je Besteuerungszeitraum, also
 * je Kalenderjahr; erst ein negativer Rest am Jahresende verfällt). Mit dem Steuerberater bestätigen. Übrige Vorsteuer (Gebühren, Verpackung, Betriebskosten) und Entnahmen wie in der echten Rechnung.
 * Schätzung, keine Steuerberatung.
 */

const r2 = (n: number) => Math.round(n * 100) / 100;

export interface SchattenInput {
  /** Bruttoumsatz inklusive Käufer-Versand. */
  umsatz: number;
  /** Wareneinkauf brutto (EÜR). */
  wareneinkauf: number;
  /** Anteil des Wareneinkaufs mit USt-Rechnung, 0..1. */
  q: number;
  /** Vorsteuer aus allem außer dem Wareneinkauf mit Rechnung (Gebühren, Verpackung, Sonstiges). */
  uebrigeVorsteuer: number;
  /** USt auf Entnahmen (in beiden Rechnungen gleich). */
  entnahmeUst: number;
  /** Echte Zahllast (Regelbesteuerung). */
  echteZahllast: number;
}

export interface Schatten {
  q: number;
  ustRegulaer: number;
  ustDifferenz: number;
  vorsteuerWare: number;
  vorsteuerUebrig: number;
  entnahmeUst: number;
  /** Gesamtdifferenz des Quartals mit Vorzeichen (Umsatz minus Einkauf des differenzbesteuerten Teils); negativ = Einkaufsüberhang. */
  differenz: number;
  /** Zahllast mit Differenzbesteuerung (Schätzung). */
  zahllast: number;
  /** Echte Zahllast. */
  echt: number;
  /** Schatten minus echt; negativ = Differenzbesteuerung wäre günstiger. */
  unterschied: number;
}

export function schattenZahllast(i: SchattenInput): Schatten {
  const q = Math.min(1, Math.max(0, i.q));
  const ustRegulaer = i.umsatz * q * IN_GROSS;
  const differenz = i.umsatz * (1 - q) - i.wareneinkauf * (1 - q);
  const ustDifferenz = IN_GROSS * Math.max(0, differenz);
  const vorsteuerWare = i.wareneinkauf * q * IN_GROSS;
  const zahllast = ustRegulaer + ustDifferenz + i.entnahmeUst - vorsteuerWare - i.uebrigeVorsteuer;
  return {
    q,
    ustRegulaer: r2(ustRegulaer),
    ustDifferenz: r2(ustDifferenz),
    differenz: r2(differenz),
    vorsteuerWare: r2(vorsteuerWare),
    vorsteuerUebrig: r2(i.uebrigeVorsteuer),
    entnahmeUst: r2(i.entnahmeUst),
    zahllast: r2(zahllast),
    echt: r2(i.echteZahllast),
    unterschied: r2(zahllast - i.echteZahllast),
  };
}

export interface DifferenzQuartal {
  id: QuarterId;
  /** Es gibt Umsatz oder Wareneinkauf in diesem Quartal; sonst bleibt die Zeile leer. */
  hatDaten: boolean;
  /** Woher q kommt: Belege gegen EÜR, oder die Annahme des Forecasts. */
  qQuelle: "belege" | "annahme";
  /** Hochrechnungsfaktor (laufendes Quartal), sonst 1. */
  faktor: number;
  wareneinkauf: number;
  schatten: Schatten;
  /** Hochgerechnet aufs Quartalsende (= Schatten, wenn abgeschlossen). */
  schattenHoch: number;
  echtHoch: number;
}

export interface DifferenzJahr {
  quartale: DifferenzQuartal[];
  /** Summe der Quartale mit Daten (laufendes Quartal hochgerechnet), mit Jahresverrechnung der Gesamtdifferenz (R8). */
  schattenSumme: number;
  echtSumme: number;
  unterschied: number;
  /** Davon die Verrechnung negativer Quartals-Differenzen im Jahr (kleiner oder gleich 0, spart Steuer gegenüber der Quartalssumme). */
  jahresVerrechnung: number;
  /** Anzahl der Quartale in der Summe. */
  mitDaten: number;
}

export function summiereJahr(quartale: DifferenzQuartal[]): DifferenzJahr {
  const have = quartale.filter((q) => q.hatDaten);
  // Quartalssumme: jedes Quartal mit seinem eigenen max(0, Differenz). Jahr: die Differenzen vorher verrechnen, erst der Rest zählt.
  const quartalsSumme = have.reduce((s, q) => s + q.schattenHoch, 0);
  const differenzJahr = have.reduce((s, q) => s + q.schatten.differenz * q.faktor, 0);
  const differenzQuartale = have.reduce((s, q) => s + q.schatten.ustDifferenz * q.faktor, 0);
  const verrechnung = IN_GROSS * Math.max(0, differenzJahr) - differenzQuartale;
  const schattenSumme = r2(quartalsSumme + verrechnung);
  const echtSumme = r2(have.reduce((s, q) => s + q.echtHoch, 0));
  return { quartale, schattenSumme, echtSumme, unterschied: r2(schattenSumme - echtSumme), jahresVerrechnung: r2(verrechnung), mitDaten: have.length };
}

export interface QuartalRohdaten {
  id: QuarterId;
  /** Echte Quartalsrechnung (computeQuarter). */
  echt: QuarterTax;
  /** Wareneinkauf laut EÜR je Monat des Quartals (null = nicht eingetragen); der Forecast-Wareneinkauf je Monat ersetzt fehlende Monate. */
  euerWare: (number | null)[];
  forecastWare: number[];
  /** Händler- und Display-Belege (brutto, mit USt-Rechnung) je Monat des Quartals. */
  belegeMitRechnung: number[];
  /** Vorsteuer, die die echte Rechnung aus diesen Belegen zieht (Händler plus Display). */
  vorsteuerAusBelegen: number;
  /** Annahme, wenn keine Belege gegen EÜR vorliegen: Anteil mit Rechnung, 0..1. Die eine Annahme der App (`REGEL_UST.ekMitRechnung`). */
  qAnnahme?: number;
  /** Hochrechnungsfaktor fürs laufende Quartal, sonst 1. */
  faktor: number;
}

/** Bildet aus den Rohdaten eines Quartals die Schattenzeile. Reine Rechnung. */
export function differenzQuartal(r: QuartalRohdaten): DifferenzQuartal {
  const months = quarterMonths(r.id);
  let ekEuer = 0;
  let belegeEuer = 0;
  let ekGesamt = 0;
  for (let i = 0; i < months.length; i++) {
    const e = r.euerWare[i];
    if (e !== null && e !== undefined && e > 0) {
      // R7: ab 2027 steht die EÜR netto, die Belege sind brutto; auf Brutto-Basis angleichen.
      const eb = wareneinkaufBrutto(months[i], e, r.belegeMitRechnung[i] ?? 0);
      ekEuer += eb;
      belegeEuer += r.belegeMitRechnung[i] ?? 0;
      ekGesamt += eb;
    } else ekGesamt += Math.max(0, r.forecastWare[i] ?? 0);
  }
  const belege = ekEuer > 0;
  const q = belege ? Math.min(1, belegeEuer / ekEuer) : Math.min(1, Math.max(0, r.qAnnahme ?? REGEL_UST.ekMitRechnung));
  const uebrig = Math.max(0, r.echt.kz66 - r.vorsteuerAusBelegen);
  const entnahmeUst = r.echt.entnahmeUst;
  const schatten = schattenZahllast({ umsatz: r.echt.gross, wareneinkauf: ekGesamt, q, uebrigeVorsteuer: uebrig, entnahmeUst, echteZahllast: r.echt.zahllast });
  return {
    id: r.id,
    hatDaten: r.echt.gross > 0 || ekEuer > 0,
    qQuelle: belege ? "belege" : "annahme",
    faktor: r.faktor,
    wareneinkauf: r2(ekGesamt),
    schatten,
    // Hochrechnung wie in der Rücklage (R2): die echte Zahllast mit einmaligen Belegen getrennt, der Unterschied wächst mit dem Quartal.
    echtHoch: r.faktor === 1 ? r2(schatten.echt) : hochgerechneteZahllast(r.echt, r.faktor),
    schattenHoch: r2((r.faktor === 1 ? schatten.echt : hochgerechneteZahllast(r.echt, r.faktor)) + schatten.unterschied * r.faktor),
  };
}
