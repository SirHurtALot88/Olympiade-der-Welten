import { berlinDayAndHour } from "../dailyRun";

/**
 * Steuerliche Regel des Shops. Bis 31.12.2026 Kleinunternehmer (§19 UStG): alle Preise und Gebuehren brutto, keine
 * Umsatzsteuer-Logik. Ab 01.01.2027 Regelbesteuerung: 19 % Umsatzsteuer auf alle Verkaeufe (auch Versand, auch Ausland),
 * Vorsteuerabzug auf eBay-Gebuehren, Anzeigen, Verpackung, Abos und den Teil des Wareneinkaufs mit Rechnung samt ausgewiesener
 * USt. Porto (Briefmarken) und Einkaufsporto haben keine USt.
 */
export interface Umsatzsteuer {
  /** Umsatzsteuersatz, 0.19. */
  satz: number;
  /** Anteil des Wareneinkaufs, fuer den eine Rechnung mit ausgewiesener USt vorliegt (0..1); nur dort gibt es Vorsteuer. */
  ekMitRechnung: number;
}

/** Erster Tag der Regelbesteuerung (Berliner Kalendertag). */
export const REGELBESTEUERUNG_AB = "2027-01-01";

/**
 * Regel ab 2027: 19 % USt, Vorsteuer auf die Haelfte des Wareneinkaufs (Annahme Chris/Opus, 05.12.2026).
 * `ekMitRechnung` ist die EINE Belegquote-Annahme der App (Preiskalkulation, Hinweis auf /steuer, Fallback der Differenz-Rechnung).
 * Der Forecast-Regler `vstWE` (Prozent) bleibt eine eigene Stellschraube des Forecasts, die Steuer-Seite liest ihn nicht mehr.
 */
export const REGEL_UST: Umsatzsteuer = { satz: 0.19, ekMitRechnung: 0.5 };

/**
 * Regel fuer die VORAUSSCHAUENDE Kalkulation (Sortiment, Empfehlungen, Marktpreise, Cockpit, Preis-Korridor, dynamischer VK):
 * Preise, die jetzt gesetzt werden, gelten fuer Verkaeufe ab Januar 2027 (Chris, 05.12.2026). An EINER Stelle zurueckdrehbar:
 * auf `null` setzen = alles wieder im Kleinunternehmer-Modell.
 */
export const PREISKALKULATION_UST: Umsatzsteuer | null = REGEL_UST;

/** Gilt am Zeitpunkt `date` (Berliner Tag) die Regelbesteuerung? Sonst null = Kleinunternehmer. */
export function umsatzsteuerAm(date: Date): Umsatzsteuer | null {
  return berlinDayAndHour(date).day >= REGELBESTEUERUNG_AB ? REGEL_UST : null;
}

/** Anteil der USt am Bruttobetrag (19/119). */
export const ustAnteil = (u: Umsatzsteuer): number => u.satz / (1 + u.satz);

/** Umsatzsteuersatz ab 2027 und der darin steckende Anteil eines Bruttobetrags: die EINE Quelle fuer Steuer-Reiter und Forecast. */
export const UST_SATZ = REGEL_UST.satz;
export const UST_IN_BRUTTO = ustAnteil(REGEL_UST);
