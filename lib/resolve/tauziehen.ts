/**
 * REGEL TAUZIEHEN (30.12., Doku `docs/regeln/tauziehen.md`): „Tauziehen“ ist ein gezogenes Format von Gewichtheben
 * (Motor `arena-engine/41-05-heben-seil.js`, Bild `46-16`).
 *
 * NUR NEUE SPIELE (Muster `ursprung`): nur dort nimmt das Format an der Ziehung teil; ein alter Spielstand bleibt
 * Zeichen für Zeichen unverändert. Gebuchte Spieltage behalten ihre Regel.
 *
 * SCHALTER `OLY_TAUZIEHEN` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Spiele bekommen das Format (Standard)
 *   "alt" | "aus"                     Rückweg: neue Spiele ohne das Format, laufende ziehen ab dem nächsten Spieltag die Schicht
 *   "alt-sofort" | "aus-sofort"       Notbremse: sofort überall die Schicht
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Tauziehen = "alt" | "neu";

export type TauziehenWechsel = RegelWechsel<Tauziehen>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type TauziehenStempel = RegelStempel<Tauziehen> & { ursprung?: "neu" };

export const TAUZIEHEN_VORGABE: Tauziehen = "neu";

const kern = definiereRegelStempel<Tauziehen>({
  feld: "tauziehen",
  envName: "OLY_TAUZIEHEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TAUZIEHEN_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
});

/** Der Wert, den der Schalter für künftige Spieltage verlangt. */
export const tauziehenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { tauziehen?: TauziehenStempel | null } | null };

function istTauziehenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.tauziehen?.ursprung === "neu";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Tauziehen> | null): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: TauziehenStempel = { ...stempel, ursprung: "neu" };
  if (JSON.stringify(gameState.seasonState.tauziehen) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, tauziehen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt nur einen vorhandenen Stempel fort. Rein und idempotent. */
export function stempleTauziehen<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!istTauziehenSpiel(gameState as Quelle)) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()));
}

/** NEUES SPIEL (einziger Weg zum Stempel). Ohne Schalter „neu“ passiert nichts. Rein und idempotent. */
export function stempleTauziehenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState || kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"));
}

/** Die Regel eines Spieltags. */
export function tauziehenFuer(gameState: Quelle, matchdayId?: string | null): Tauziehen {
  if (!istTauziehenSpiel(gameState)) return "alt";
  const stempel = gameState?.seasonState?.tauziehen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return kern.schalter();
}

/** NOTBREMSE: „aus-sofort“ bzw. „alt-sofort“ schaltet jeden Rechenweg sofort auf alt. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_TAUZIEHEN ?? process.env.OLY_TAUZIEHEN ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Nimmt „Tauziehen“ in diesem Spiel an der Ziehung teil? (Nur der Ursprung zählt; die Saison wird zu Beginn gezogen.) */
export function tauziehenInDerZiehung(gameState: Quelle): boolean {
  return istTauziehenSpiel(gameState) && !notbremse() && kern.schalter() === "neu";
}

/** Darf ein gezogenes „Tauziehen“ an diesem Spieltag gespielt werden? Sonst gilt die Schicht. */
export function tauziehenAktivFuer(gameState: Quelle, matchdayId?: string | null): boolean {
  return !notbremse() && tauziehenFuer(gameState, matchdayId) === "neu";
}
