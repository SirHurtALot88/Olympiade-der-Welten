/**
 * REGEL WETTESSEN_GERICHTE (27.12., Doku `docs/regeln/wettessen-gerichte.md`).
 *
 * Chris am 27.12.: „wettessen geht vom essen und den punkten zu schnell“, eigene Bilder je Gericht, „alles muss eine bewusste wahl sein“.
 * Motor `arena-engine/40-22-wettessen-gerichte.js`, Bild `45-17`.
 *
 * NUR NEUE SPIELE (Muster `ursprung`): ein Spielstand ohne Stempel bleibt Zeichen für Zeichen unverändert.
 * Gebuchte Spieltage behalten ihre Regel.
 *
 * SCHALTER `OLY_WETTESSEN_GERICHTE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Spiele bekommen die Regel (Standard)
 *   "alt" | "aus"                     Rückweg: keine neue Regel, Spiele mit der Regel rechnen ab dem nächsten Spieltag alt
 *   "alt-sofort" | "aus-sofort"       Notbremse: jeder Rechenweg sofort alt, auch für gestempelte Spiele
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type WettessenGerichte = "alt" | "neu";

export type WettessenGerichteWechsel = RegelWechsel<WettessenGerichte>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type WettessenGerichteStempel = RegelStempel<WettessenGerichte> & { ursprung?: "neu" };

export const WETTESSEN_GERICHTE_VORGABE: WettessenGerichte = "neu";

const kern = definiereRegelStempel<WettessenGerichte>({
  feld: "wettessenGerichte",
  envName: "OLY_WETTESSEN_GERICHTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: WETTESSEN_GERICHTE_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
});

/** Der Wert, den der Schalter für künftige Spieltage verlangt. */
export const wettessenGerichteSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { wettessenGerichte?: WettessenGerichteStempel | null } | null };

function istGerichteSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.wettessenGerichte?.ursprung === "neu";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<WettessenGerichte> | null): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: WettessenGerichteStempel = { ...stempel, ursprung: "neu" };
  if (JSON.stringify(gameState.seasonState.wettessenGerichte) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, wettessenGerichte: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt nur einen vorhandenen Stempel fort. Rein und idempotent. */
export function stempleWettessenGerichte<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!istGerichteSpiel(gameState as Quelle)) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()));
}

/** NEUES SPIEL (einziger Weg zum Stempel). Ohne Schalter „neu“ passiert nichts. Rein und idempotent. */
export function stempleWettessenGerichteNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState || kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"));
}

/** Die Regel eines Spieltags. */
export function wettessenGerichteFuer(gameState: Quelle, matchdayId?: string | null): WettessenGerichte {
  if (!istGerichteSpiel(gameState)) return "alt";
  const stempel = gameState?.seasonState?.wettessenGerichte;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return kern.schalter();
}

/** NOTBREMSE: „aus-sofort“ bzw. „alt-sofort“ schaltet jeden Rechenweg sofort auf alt. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_WETTESSEN_GERICHTE ?? process.env.OLY_WETTESSEN_GERICHTE ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Gilt die Regel an diesem Spieltag? */
export function wettessenGerichteAktivFuer(gameState: Quelle, matchdayId?: string | null): boolean {
  return !notbremse() && wettessenGerichteFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: `formatByDisciplineId.wettessenGerichte = "an"`, nur fürs Wettessen. */
export function wettessenGerichteUmschlag(gameState: Quelle, disziplin: string | null | undefined, matchdayId?: string | null): { wettessenGerichte?: "an" } {
  return (disziplin === "alle" || disziplin === "wettessen") && wettessenGerichteAktivFuer(gameState, matchdayId) ? { wettessenGerichte: "an" } : {};
}
