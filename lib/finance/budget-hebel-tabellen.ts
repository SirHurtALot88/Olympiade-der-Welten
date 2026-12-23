/**
 * BUDGET-HEBEL (13.12., Regel `lib/resolve/budget-hebel.ts`): die EINE Tabelle aller Stufen der vier Hebel im Budget-Gespraech mit dem Vorstand.
 * Konzept und Mockup: PR #2024 (`docs/design/budget-gespraech-hebel-07-12.md`), Bau und Anpassungen: `docs/design/budget-gespraech-hebel-bau-13-12.md`.
 *
 * Punkte je Charakter in der Reihenfolge Antreiber / Kaufmann / Kassenwart. „Preis“ = Bitte (kostet Punkte), „Gewicht“ = Zusage (bringt
 * Punkte). Wo die Zahl schon im Code stand (`vorstand-gespraech.ts`), steht sie hier nur als Verweis; neue Startwerte sind markiert und
 * gehoeren nach der Messung (Konzept Abschnitt 5) einmal nachgestellt. Rein, ohne Spielstand; nichts hier ist eine Geldstrafe.
 */
import type { GespraechCharakter } from "@/lib/finance/vorstand-gespraech";

/** Leiter der Freigabe-Quote mit dem Vorgriff auf 110 %. Die 50 % sind keine waehlbare Stufe, nur ein moeglicher Vorschlag. */
export const QUOTEN_LEITER = [0.5, 0.7, 0.8, 0.9, 1, 1.1] as const;
/** Hoechstens so viele Stufen vom Vorschlag weg (Chris-Konzept, offene Frage 4). */
export const AMBITION_MAX_SCHRITTE = 2;
/** Der Vorgriff ueber 100 % kommt aus der Ruecklage; 5 % der Kasse bleiben immer stehen (derselbe Puffer wie „Alles auf eine Karte“). */
export const VORGRIFF_QUOTE = 1.1;

export type AmbitionSchritt = -2 | -1 | 0 | 1 | 2;
export type RuecklageStufe = "eisern" | "vorsichtig" | "normal" | "locker" | "mutig";
export type GehaltsrahmenStufe = "stars" | "grosszuegig" | "vorschlag" | "diszipliniert" | "sparkurs";
export type InvestitionStufe = 0 | 0.05 | 0.1 | 0.15;

export const AMBITION_SCHRITTE: readonly AmbitionSchritt[] = [2, 1, 0, -1, -2];
export const RUECKLAGE_STUFEN: readonly RuecklageStufe[] = ["eisern", "vorsichtig", "normal", "locker", "mutig"];
export const GEHALTSRAHMEN_STUFEN: readonly GehaltsrahmenStufe[] = ["stars", "grosszuegig", "vorschlag", "diszipliniert", "sparkurs"];
export const INVESTITION_STUFEN: readonly InvestitionStufe[] = [0.15, 0.1, 0.05, 0];

export const AMBITION_NAME: Record<AmbitionSchritt, string> = { 2: "Angriff", 1: "Ehrgeizig", 0: "Ziel des Vorstands", "-1": "Bescheiden", "-2": "Sicherheitskurs" } as Record<AmbitionSchritt, string>;
/** Plaetze gegen das Ziel des Vorstands (positiv = besser). */
export const AMBITION_PLAETZE: Record<AmbitionSchritt, number> = { 2: 2, 1: 1, 0: 0, "-1": -2, "-2": -3 } as Record<AmbitionSchritt, number>;

/** Preis einer Stufe nach oben: 14 je Stufe, die Stufe auf 110 % kostet 16 (ECHT, `BITTE_PREIS.stufe` = 14; die 16 ist NEU). */
export const AMBITION_PREIS_STUFE = 14;
export const AMBITION_PREIS_STUFE_VORGRIFF = 16;
/** Zusage „Ziel besser“ je Plaetze: 1 Platz = `ZUSAGE_WERT.zielhoch` (ECHT), 2 Plaetze NEU. */
export const AMBITION_ZUSAGE_ZIEL: Record<1 | 2, Record<GespraechCharakter, number>> = {
  1: { antreiber: 8, kaufmann: 5, kassenwart: 2 },
  2: { antreiber: 14, kaufmann: 9, kassenwart: 4 },
};
/** Bitte „Ziel tiefer“: Bescheiden (2 Plaetze) ECHT, Sicherheitskurs (3 Plaetze) NEU. */
export const AMBITION_PREIS_ZIEL_TIEF: Record<1 | 2, Record<GespraechCharakter, number>> = {
  1: { antreiber: 16, kaufmann: 10, kassenwart: 6 },
  2: { antreiber: 24, kaufmann: 15, kassenwart: 9 },
};
/** Zusage „Freigabe tiefer“: Bescheiden 4 (ECHT), Sicherheitskurs 8 (NEU). */
export const AMBITION_ZUSAGE_STUFE_TIEF: Record<1 | 2, number> = { 1: 4, 2: 8 };
/**
 * Zusatz fürs Vertrauen am Saisonende aus dem gewählten Ehrgeiz: erreicht / verfehlt. Genau das, was gebucht wird
 * (`vorstand-gespraech-zielhoch` bzw. `zielTief`). Beim Ziel des Vorstands selbst gibt es keinen Zusatz: dort zählt nur
 * der Endplatz gegen die Erwartung (`lib/finance/budget-ziel-buchung.ts`).
 */
export const AMBITION_FOLGE: Record<AmbitionSchritt, { ok: number; nein: number }> = {
  2: { ok: 0.6, nein: -0.6 },
  1: { ok: 0.5, nein: -0.5 },
  0: { ok: 0, nein: 0 },
  [-1]: { ok: 0.3, nein: -0.4 },
  [-2]: { ok: 0.2, nein: -0.3 },
};

/** Zusage Ruecklage halten: Eisern NEU, Vorsichtig ECHT (`BUDGET_ZUSAGE_WERT.ruecklageVoll`). Vertrauen sofort: +0,30 / +0,20. */
export const RUECKLAGE_ZUSAGE: Record<"eisern" | "vorsichtig", Record<GespraechCharakter, number>> = {
  eisern: { antreiber: 2, kaufmann: 5, kassenwart: 8 },
  vorsichtig: { antreiber: 1, kaufmann: 3, kassenwart: 5 },
};
export const RUECKLAGE_SOFORT: Record<RuecklageStufe, number> = { eisern: 0.3, vorsichtig: 0.2, normal: 0, locker: -0.25, mutig: -0.5 };
/** Anteil der Ruecklage, der angezapft wird (Locker ein Viertel NEU, Mutig die Haelfte ECHT). */
export const RUECKLAGE_ANZAPF_ANTEIL: Record<"locker" | "mutig", number> = { locker: 0.25, mutig: 0.5 };
/** Preis je Viertel x Charakterfaktor (ECHT: `BITTE_PREIS.anzapfJeViertel` x `ANZAPF_FAKTOR`). */
export const RUECKLAGE_ANZAPF_VIERTEL: Record<"locker" | "mutig", number> = { locker: 1, mutig: 2 };
/**
 * Anteil der vollen Regel-Ruecklage, den das Team haelt: bis Saison 2 laeuft das erste Fenster mit der halben Regel
 * (`RUECKLAGE_ERSTES_FENSTER`), ab Saison 3 mit der vollen. Normal = die Regel (heutiges Verhalten); Vorsichtig bis Saison 2 = die volle
 * Ruecklage (ECHT: Zusage „Ruecklage voll“), sonst 125 %; Eisern 125 % bzw. 150 %.
 */
export function ruecklageAnteilVoll(stufe: "eisern" | "vorsichtig" | null | undefined, saisonNr: number): number | null {
  if (!stufe) return null;
  if (saisonNr <= 2) return stufe === "eisern" ? 1.25 : 1;
  return stufe === "eisern" ? 1.5 : 1.25;
}

/** Gehaltsrahmen: Aufschlag bzw. Abschlag auf den Gehaltstopf des Vorschlags. Sparkurs nie unter 75 % der Basis (`GEHALTS_QUOTE_UNTERGRENZE`). */
export const GEHALTSRAHMEN_ANTEIL: Record<GehaltsrahmenStufe, number> = { stars: 0.1, grosszuegig: 0.05, vorschlag: 0, diszipliniert: 0, sparkurs: -0.1 };
/** Preis (Bitte) nach oben: Grundpreis x Charakterfaktor (0,8 / 1 / 1,6, gerundet), NEU. */
export const GEHALTSRAHMEN_PREIS_GRUND: Record<"stars" | "grosszuegig", number> = { stars: 12, grosszuegig: 6 };
/** Zusagen nach unten: Diszipliniert = heutige Zusage „Gehaltsdeckel“ (ECHT 2 / 4 / 6), Sparkurs NEU. */
export const GEHALTSRAHMEN_ZUSAGE: Record<"diszipliniert" | "sparkurs", Record<GespraechCharakter, number>> = {
  diszipliniert: { antreiber: 2, kaufmann: 4, kassenwart: 6 },
  sparkurs: { antreiber: 4, kaufmann: 7, kassenwart: 10 },
};
/** Zusatzfolge bei verfehltem Rang-Ziel (nur nach oben), NEU. */
export const GEHALTSRAHMEN_FOLGE_VERFEHLT: Record<"stars" | "grosszuegig", number> = { stars: -0.2, grosszuegig: -0.1 };

/** Investitionen: gebundener Anteil des Transfertopfs fuer Arena und Gebaeude. Gewicht je Charakter, Vertrauen am Saisonende investiert / nicht (NEU). */
export const INVESTITION_ZUSAGE: Record<0.05 | 0.1 | 0.15, Record<GespraechCharakter, number>> = {
  0.05: { antreiber: 1, kaufmann: 3, kassenwart: 4 },
  0.1: { antreiber: 2, kaufmann: 5, kassenwart: 7 },
  0.15: { antreiber: 3, kaufmann: 7, kassenwart: 10 },
};
export const INVESTITION_FOLGE: Record<0.05 | 0.1 | 0.15, number> = { 0.05: 0.1, 0.1: 0.15, 0.15: 0.2 };
export const INVESTITION_NAME: Record<InvestitionStufe, string> = { 0.15: "Großer Ausbau", 0.1: "Ausbau", 0.05: "Kleiner Ausbau", 0: "Alles in den Kader" };

/** Sonderantrag und „Vertrauen einsetzen“ bleiben, wie sie sind (ECHT: Preis 20, +0,75 / −1,00 bzw. Gewicht 3, −0,25). */

export function ambitionSchrittAusAmbition(ambition: "tief" | "ziel" | "hoch" | "alles"): AmbitionSchritt {
  return ambition === "tief" ? -1 : ambition === "hoch" ? 1 : 0;
}

export function charakterPreis(grund: number, charakter: GespraechCharakter): number {
  const faktor = charakter === "antreiber" ? 0.8 : charakter === "kassenwart" ? 1.6 : 1;
  return Math.round(grund * faktor);
}

/**
 * Die Quote, die ein Schritt gegen den Vorschlag ergibt, oder `null`, wenn er nicht geht: hoechstens zwei Stufen, nicht ueber 110 %, nicht
 * unter 70 % (50 % ist nur ein Vorschlag, keine Wahl) und in Saison 1 nicht unter 80 %. Ein Schritt, der die Leiter gar nicht verlaesst
 * (Vorschlag 100 %, Schritt +2), geht nicht: er waere derselbe wie +1.
 */
export function quoteFuerSchritt(quoteVorschlag: number, schritt: AmbitionSchritt, saisonNr: number, s1Untergrenze = 0.8): number | null {
  const i0 = QUOTEN_LEITER.findIndex((q) => Math.abs(q - quoteVorschlag) < 1e-9);
  if (i0 < 0) return null;
  const i = i0 + schritt;
  if (i < 0 || i >= QUOTEN_LEITER.length) return null;
  const q = QUOTEN_LEITER[i]!;
  if (schritt === 0) return q;
  if (schritt < 0 && q < 0.7 - 1e-9) return null;
  // Chris 13.12.: der Vorgriff auf 110 % geht erst ab Saison 3 (Mensch und KI gleich), vorher ist die Ruecklage noch nicht voll.
  if (q > 1 + 1e-9 && saisonNr <= 2) return null;
  if (saisonNr <= 1 && q < s1Untergrenze - 1e-9) return null;
  return q;
}

/** Preis der Bitte „Freigabe nach oben“ fuer einen Schritt: 14 je Stufe, die Stufe auf 110 % kostet 16. */
export function ambitionPreisHoch(quoteVorschlag: number, schritt: 1 | 2): number {
  let preis = 0;
  const i0 = QUOTEN_LEITER.findIndex((q) => Math.abs(q - quoteVorschlag) < 1e-9);
  for (let k = 1; k <= schritt; k += 1) {
    const q = QUOTEN_LEITER[i0 + k];
    if (q == null) break;
    preis += q >= VORGRIFF_QUOTE - 1e-9 ? AMBITION_PREIS_STUFE_VORGRIFF : AMBITION_PREIS_STUFE;
  }
  return preis;
}
