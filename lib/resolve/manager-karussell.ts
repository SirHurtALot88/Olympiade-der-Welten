/**
 * REGEL MANAGER_KARUSSELL (27.12.): die KI-Klubs entlassen und holen Manager.
 *
 * Chris (27.12.): „Das Manager-Karussell hatte ich eigentlich auch erwartet, dass es das schon länger gibt. Weil wir ja [...]
 * 100 GMs haben und 40 Teams. Und die sollen ja entlassen werden. Und es sollen ja auch andere kommen, die sich dann spürbar
 * auswirken“ und „War der Einfluss nicht 30 bis 50% von dem neuen Manager?“.
 *
 * Mit Stempel: Entlassung auch mitten in der Saison (lib/season/manager-karussell.ts), Einfluss 30 bis 50 %, Deckelung der
 * Wechsel je Saison, Wechselliste `seasonState.managerWechsel` und Meldung im Arenaboten.
 *
 * NUR NEUE SPIELE (Muster menschen-regel.ts): Laden, Saisonwechsel und Spieltag führen den Stempel fort und legen nie einen an.
 *
 * SCHALTER (nur Server; der Stand steht im Stempel, damit Browser und Server dasselbe sehen):
 *   `OLY_MANAGER_KARUSSELL=alt`         aus ab dem nächsten gewerteten Spieltag
 *   `OLY_MANAGER_KARUSSELL=aus-sofort`  Notbremse, wirkt sofort
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ManagerKarussell = "alt" | "neu";

export type ManagerKarussellWechsel = RegelWechsel<ManagerKarussell>;

/** `ursprung: "neu"` = mit der Regel angelegt. */
export type ManagerKarussellStempel = RegelStempel<ManagerKarussell> & { ursprung?: "neu" };

export const MANAGER_KARUSSELL_VORGABE: ManagerKarussell = "neu";

const kern = definiereRegelStempel<ManagerKarussell>({
  feld: "managerKarussell",
  envName: "OLY_MANAGER_KARUSSELL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MANAGER_KARUSSELL_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const managerKarussellSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { managerKarussell?: ManagerKarussellStempel | null } | null };

function notbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_MANAGER_KARUSSELL"] || process.env["OLY_MANAGER_KARUSSELL"] || "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

function stempelVon(gameState: Quelle | null | undefined): ManagerKarussellStempel | null {
  const stempel = gameState?.seasonState?.managerKarussell;
  return stempel?.ursprung === "neu" && stempel.wechsel?.length ? stempel : null;
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<ManagerKarussell> | null): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: ManagerKarussellStempel = { seasonId: stempel.seasonId, wechsel: stempel.wechsel, ursprung: "neu" };
  if (JSON.stringify(gameState.seasonState.managerKarussell) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, managerKarussell: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt einen vorhandenen Stempel fort, legt nie einen an. Rein und idempotent. */
export function stempleManagerKarussell<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!stempelVon(gameState as Quelle)) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1. Rein und idempotent. */
export function stempleManagerKarussellNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (stempelVon(gameState as Quelle)) return stempleManagerKarussell(gameState);
  if (kern.schalter() === "alt") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"));
}

/** Gilt das Manager-Karussell an diesem Spieltag? Ohne Stempel immer `alt`. */
export function managerKarussellFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): ManagerKarussell {
  const stempel = stempelVon(gameState);
  if (!stempel || notbremse()) return "alt";
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  // Zwischen Saisonwechsel und erstem Stempeln gilt der zuletzt gueltige Wert weiter.
  if (stempel.seasonId !== saisonId) return stempel.wechsel[stempel.wechsel.length - 1].format;
  return kern.fuer(gameState, matchdayId);
}

export function managerKarussellAktiv(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  return managerKarussellFuer(gameState, matchdayId) === "neu";
}
