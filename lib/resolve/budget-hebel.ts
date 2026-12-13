/**
 * REGEL BUDGET_HEBEL (13.12.): das Budget-Gespraech mit dem Vorstand hat vier Hebel mit je vier bis fuenf Stufen (Ambition 70 bis 110 %,
 * Ruecklage, Gehaltsrahmen, Investitionen) und den Sonderantrag als schmale Leiste, statt drei grosser Karten.
 *
 * ANLASS, Chris am 07.12., wörtlich: „grundidee und umsetzung geil, wünsche mir nur ggf. noch mehr optionen zum balancieren wenn möglich?
 * Mockup? 3-4 spalten / einstellungen wären gut und dann sonderantrag als kleines extra feld kompakter“ und „du kannst auch noch mehr
 * optionen je spalte freigeben also zb 110% und 70% etc.“; am 13.12.: „Das Budgetgespräch soll auch verbessert werden.“
 * Konzept und Mockup: PR #2024 (`docs/design/budget-gespraech-hebel-07-12.md`), Bau und Anpassungen: `docs/design/budget-gespraech-hebel-bau-13-12.md`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.budgetHebel`).
 * Neues Spiel: ab Saison 1. Laufender Spielstand: ERST AB DEM NAECHSTEN SAISONWECHSEL (`neuErstAbSaisonwechsel`); eine schon
 * unterschriebene Vereinbarung behaelt ihre Wirkung. Rueckweg `alt`: das Gespraech zeigt wieder die drei Karten, bestehende Staende rechnen weiter.
 *
 * SCHALTER `OLY_BUDGET_HEBEL` (nur Server, compose + `deploy/hetzner/.env`):
 *   nicht gesetzt | "neu" | "an"            vier Hebel (Standard)
 *   "alt" | "aus" | "0" | "false"           neue Saisons wieder mit den drei Karten (Rueckweg, ab dem naechsten gewerteten Spieltag)
 *   "alt-sofort" | "aus-sofort"             NOTBREMSE: die neuen Hebel-Felder wirken auch in schon unterschriebenen Vereinbarungen nicht mehr
 * Jeder Rechenweg fragt `budgetHebelAktivFuer(gameState)`, nie die Variable (ausser die Notbremse, wie bei `transferBilanzNotbremse`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type BudgetHebel = "alt" | "neu";

export type BudgetHebelWechsel = RegelWechsel<BudgetHebel>;

export type BudgetHebelStempel = RegelStempel<BudgetHebel>;

export const BUDGET_HEBEL_VORGABE: BudgetHebel = "neu";

const kern = definiereRegelStempel<BudgetHebel>({
  feld: "budgetHebel",
  envName: "OLY_BUDGET_HEBEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: BUDGET_HEBEL_VORGABE,
  neuErstAbSaisonwechsel: true,
  nurBattle: false,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const budgetHebelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function budgetHebelStempelNachLaden(gameState: RegelStempelQuelle, schalter: BudgetHebel = budgetHebelSchalter()): BudgetHebelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.budgetHebel`. Rein und idempotent. */
export function stempleBudgetHebel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function budgetHebelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): BudgetHebel {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_BUDGET_HEBEL=alt-sofort` (oder `aus-sofort`): die neuen Felder wirken nirgends mehr, auch nicht in schon gestempelten Vereinbarungen. */
export function budgetHebelNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_BUDGET_HEBEL"] ?? process.env["OLY_BUDGET_HEBEL"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Zeigt und rechnet das Budget-Gespraech dieser Saison mit den vier Hebeln? Stempel „neu“ und keine Notbremse. */
export function budgetHebelAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  if (budgetHebelNotbremse()) return false;
  return budgetHebelFuer(gameState, matchdayId) === "neu";
}
