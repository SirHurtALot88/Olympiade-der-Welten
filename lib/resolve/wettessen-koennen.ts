/**
 * REGEL WETTESSEN_KOENNEN (28.12., Doku `docs/regeln/wettessen-gerichte.md`, Abschnitt „Bessere Esser gewinnen öfter“).
 *
 * Ziel: Im Wettessen mit Gerichten gewinnt die bessere Eignung öfter (rho je Spiel mindestens 0,75). Matrix unverändert.
 *
 * NEUE SPIELE bekommen die Regel ab Saison 1. Ein LAUFENDES Spiel bekommt sie nur mit `OLY_WETTESSEN_KOENNEN=laufend`, und dann
 * erst ab dem nächsten Saisonwechsel.
 *
 * SCHALTER `OLY_WETTESSEN_KOENNEN` (Server):
 *   nicht gesetzt | "neu" | "an"      nur neue Spiele (Standard)
 *   "laufend"                         zusätzlich laufende Spiele ab der nächsten Saison
 *   "alt" | "aus"                     Rückweg: keine neue Regel, Spiele mit der Regel rechnen ab dem nächsten Spieltag alt
 *   "alt-sofort" | "aus-sofort"       Notbremse: jeder Rechenweg sofort alt, auch für gestempelte Spiele
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type WettessenKoennen = "alt" | "neu";
export type WettessenKoennenWechsel = RegelWechsel<WettessenKoennen>;
export type WettessenKoennenStempel = RegelStempel<WettessenKoennen>;
export const WETTESSEN_KOENNEN_VORGABE: WettessenKoennen = "neu";

const kern = definiereRegelStempel<WettessenKoennen>({
  feld: "wettessenKoennen",
  envName: "OLY_WETTESSEN_KOENNEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: WETTESSEN_KOENNEN_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  neuErstAbSaisonwechsel: true,
});

export const wettessenKoennenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { wettessenKoennen?: WettessenKoennenStempel | null } | null };

const roh = (): string =>
  (process.env.NEXT_PUBLIC_OLY_WETTESSEN_KOENNEN ?? process.env.OLY_WETTESSEN_KOENNEN ?? "").trim().toLowerCase();

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: WettessenKoennenStempel | null): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  if (JSON.stringify(gameState.seasonState.wettessenKoennen) === JSON.stringify(stempel)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, wettessenKoennen: stempel } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt einen vorhandenen Stempel fort; ohne Stempel nur mit „laufend“. Rein und idempotent. */
export function stempleWettessenKoennen<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  const vorhanden = (gameState as Quelle)?.seasonState?.wettessenKoennen;
  if (!vorhanden && roh() !== "laufend") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()));
}

/** NEUES SPIEL: Stempel ab Saison 1, außer beim Rückweg. Rein und idempotent. */
export function stempleWettessenKoennenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState || kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"));
}

/** Die Regel eines Spieltags; ohne Stempel immer „alt“. */
export function wettessenKoennenFuer(gameState: Quelle, matchdayId?: string | null): WettessenKoennen {
  const stempel = gameState?.seasonState?.wettessenKoennen;
  if (!stempel) return "alt";
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return kern.schalter();
}

/** Gilt die Regel an diesem Spieltag? („aus-sofort“ bzw. „alt-sofort“ schaltet jeden Rechenweg sofort auf alt.) */
export function wettessenKoennenAktivFuer(gameState: Quelle, matchdayId?: string | null): boolean {
  const r = roh();
  if (r === "aus-sofort" || r === "alt-sofort") return false;
  return wettessenKoennenFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: `formatByDisciplineId.wettessenKoennen = "neu"`, nur fürs Wettessen. */
export function wettessenKoennenUmschlag(gameState: Quelle, disziplin: string | null | undefined, matchdayId?: string | null): { wettessenKoennen?: "neu" } {
  const passt = disziplin === "alle" || disziplin === "wettessen";
  return passt && wettessenKoennenAktivFuer(gameState, matchdayId) ? { wettessenKoennen: "neu" } : {};
}
