/**
 * ANZEIGE DES BUDGETS IM STARTDRAFT (23.12., nur Anzeige, die Kaufsperre rechnet unveraendert).
 *
 * Mit `kiGeldNutzen` gibt es im Startdraft keinen eigenen Gehaltsdeckel (Chris 22.12.): Abloesen und Gehalt ueber dem Sockel `haltbarFeste` zahlen aus EINER Kasse
 * (`pruefeKaufGegenRahmen`). `gehalt.gesamt` rechnet deshalb „Vorstandsbetrag + ganze freie Kasse“ (Sperrwert, nie bindend) und darf so nicht als „Gehaltstopf“ gezeigt werden:
 * gezeigt wird der Vorstandsbetrag, als Transfertopf die freie Kasse, und dazu ein Satz, was wirklich gilt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand, pflichtKaderFuer, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";

export type DraftKasse = {
  /** Was fuer Abloesen und Gehalt ueber dem Sockel zusammen noch frei ist. */
  frei: number;
  /** Gehaltssumme je Saison, bis zu der ein Vertrag die Kasse nicht belastet. */
  sockel: number;
  /** Bis zu diesem Kader sperrt der Vorstand keinen Kauf. */
  pflicht: number;
  /** Ruecklage des Vorstands: die freie Kasse oben ist das Konto abzueglich dieses Betrags. Bis zum Pflichtkader darf man sie angreifen. */
  ruecklage: number;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Die gemeinsame Kasse im laufenden Startdraft; `null` ausserhalb davon und ohne die Regel. */
export function draftKasseAus(gameState: GameState, stand: VorstandBudgetStand): DraftKasse | null {
  const draft = gameState.seasonState?.ligaDraft;
  if (!draft || draft.status === "fertig" || !stand.gedeckelt) return null;
  const { haltbarPufferRoh, haltbarFeste } = stand.gehalt;
  if (haltbarPufferRoh == null || haltbarFeste == null) return null;
  return { frei: stand.investition.freiAbloese ?? stand.investition.frei, sockel: haltbarFeste, pflicht: pflichtKaderFuer(gameState), ruecklage: r2(stand.kaderpflicht?.notruecklage ?? 0) };
}

/** Der Budgetstand, wie ihn Seiten ZEIGEN. Nie fuer Sperren oder Buchungen benutzen. Zweimal angewendet aendert sich nichts. */
export function anzeigeBudgetStand(gameState: GameState, stand: VorstandBudgetStand): VorstandBudgetStand {
  if (!draftKasseAus(gameState, stand)) return stand;
  const ueberSockel = Math.max(0, stand.gehalt.ausgegeben - stand.gehalt.haltbarFeste!);
  const kassenTeil = Math.max(0, stand.gehalt.haltbarPufferRoh! - ueberSockel);
  const gehalt = r2(Math.max(0, stand.gehalt.gesamt - kassenTeil));
  return {
    ...stand,
    investition: { ...stand.investition, gesamt: r2(stand.investition.ausgegeben + stand.investition.frei) },
    gehalt: { ...stand.gehalt, gesamt: gehalt, frei: r2(Math.max(0, gehalt - stand.gehalt.ausgegeben)), haltbarPufferRoh: 0 },
  };
}

export function berechneAnzeigeBudgetStand(gameState: GameState, teamId: string): VorstandBudgetStand {
  return anzeigeBudgetStand(gameState, berechneVorstandBudgetStand(gameState, teamId));
}

/** So viel eines neuen Gehalts muss die gemeinsame Kasse tragen (der Teil ueber dem Sockel, ohne Apron-Abgabe). */
export function draftKasseMehr(kasse: DraftKasse, gehaltBisher: number, gehalt: number): number {
  return r2(Math.max(0, gehaltBisher + gehalt - kasse.sockel) - Math.max(0, gehaltBisher - kasse.sockel));
}

/**
 * Warnung beim Pick: das Konto (`kasse`) faellt durch die Abloese unter die Ruecklage. `preis` als Spanne bei verdeckter Abloese (nie die genaue Zahl nennen).
 * Reine Warnung, Kaufen bleibt erlaubt.
 */
export function draftRuecklageWarnung(ruecklage: number, kasse: number, preis: { von: number; bis: number }): "greift" | "moeglich" | null {
  if (!(ruecklage > 0.005)) return null;
  if (kasse - preis.von < ruecklage - 0.005) return "greift";
  return kasse - preis.bis < ruecklage - 0.005 ? "moeglich" : null;
}

/** Der Satz zur Warnung. */
export function draftRuecklageSatz(art: "greift" | "moeglich", ruecklage: number, c: (v: number) => string): string {
  return art === "greift" ? `⚠ Greift die Rücklage des Vorstands an (${c(ruecklage)}).` : `⚠ Kann die Rücklage des Vorstands angreifen (${c(ruecklage)}).`;
}

/** Der eine Satz unter den Toepfen. `c` formatiert einen Betrag samt „C“. */
export function draftKasseSatz(kasse: DraftKasse, c: (v: number) => string): string {
  return `Im Startdraft zahlst du Ablösen und hohe Gehälter aus derselben Kasse: zusammen höchstens ${c(kasse.frei)}.`;
}

/** Die genaue Regel als Hover. */
export function draftKasseHover(kasse: DraftKasse, c: (v: number) => string): string {
  return `Gehälter bis ${c(kasse.sockel)} je Saison (Einnahmen ohne Startgeld, dazu vorsichtig Tickets und Marketing) kosten aus dieser Kasse nichts. Jedes C darüber zählt mit den Ablösen zusammen, samt Apron-Abgabe. Bis zum ${kasse.pflicht}. Spieler sperrt der Vorstand keinen Kauf.`;
}

/** So viele Spieler zum Marktpreis traegt die eine Kasse (Kader-Ausblick): `n * fee + max(0, n * gehalt - sockel) <= frei`. */
export function draftKassenPlaetze(kasse: DraftKasse, platzFee: number, platzGehalt: number): number {
  return Math.max(0, Math.min(kasse.frei / platzFee, (kasse.frei + kasse.sockel) / (platzFee + platzGehalt)));
}
