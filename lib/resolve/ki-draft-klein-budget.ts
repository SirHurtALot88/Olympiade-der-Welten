/**
 * REGEL KI_DRAFT_KLEIN_BUDGET (18.12.): Draft-Kaderplan fuer Teams mit kleinem Startgeld.
 *
 * ANLASS (Pruefung der 8 neuen Teams, 40-Teams-Draft): Pitch Invaders (P-I, Startgeld 165, das kleinste) nahm mit dem ersten Pick den
 * schwaechsten Spieler der Liga (Byrnja, OVR 1). Der Kaderplan rechnet fuer ALLE Plaetze bis Opt (14) die billigsten Preise gegen die
 * Konkurrenz von 40 Teams; traegt die Kasse das nur mit lauter Fuellern, ist der erste Platz nicht zum Platzpreis (12) kaufbar, und
 * die Auswahl schrumpft auf drei Fueller. Neu: traegt der Rahmen nicht alle Plaetze, plant er so viele Plaetze, wie er zum Platzpreis
 * tragen kann (nie unter Kader 10), statt den ersten Platz zu verschenken. Startgeld bleibt unveraendert (bestimmt Chris).
 * Doku `docs/regeln/ki-draft-klein-budget.md`; Logik in `kaderplanRahmen` (`lib/ai/organic-squad/draft-builder.ts`), nur im Draft.
 *
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiDraftKleinBudget`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_DRAFT_KLEIN_BUDGET` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiDraftKleinBudget = "alt" | "neu";

export type KiDraftKleinBudgetWechsel = RegelWechsel<KiDraftKleinBudget>;

export type KiDraftKleinBudgetStempel = RegelStempel<KiDraftKleinBudget>;

export const KI_DRAFT_KLEIN_BUDGET_VORGABE: KiDraftKleinBudget = "neu";

const kern = definiereRegelStempel<KiDraftKleinBudget>({
  feld: "kiDraftKleinBudget",
  envName: "OLY_KI_DRAFT_KLEIN_BUDGET",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_DRAFT_KLEIN_BUDGET_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiDraftKleinBudgetSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiDraftKleinBudgetStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiDraftKleinBudget = kiDraftKleinBudgetSchalter()): KiDraftKleinBudgetStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiDraftKleinBudget`. Rein und idempotent. */
export function stempleKiDraftKleinBudget<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiDraftKleinBudgetFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiDraftKleinBudget {
  return kern.fuer(gameState, matchdayId);
}
