/**
 * REGEL SPIELER_WUENSCHE (29.12.). Wünsche am Verhandlungstisch, Doku `docs/regeln/spieler-wuensche.md`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.spielerWuensche`);
 * gebuchte Spieltage behalten ihren Wert. NUR NEUE SPIELE: laufende Spiele bleiben unveraendert (`nur-neue-spiele.ts`).
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SPIELER_WUENSCHE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istNeuesSpielMit, stempleNeuesSpielMarke, stempleNurNeueSpiele } from "@/lib/resolve/nur-neue-spiele";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SpielerWuensche = "alt" | "neu";

export type SpielerWuenscheWechsel = RegelWechsel<SpielerWuensche>;

export type SpielerWuenscheStempel = RegelStempel<SpielerWuensche>;

export const SPIELER_WUENSCHE_VORGABE: SpielerWuensche = "neu";

const kern = definiereRegelStempel<SpielerWuensche>({
  feld: "spielerWuensche",
  envName: "OLY_SPIELER_WUENSCHE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPIELER_WUENSCHE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const spielerWuenscheSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function spielerWuenscheStempelNachLaden(gameState: RegelStempelQuelle, schalter: SpielerWuensche = spielerWuenscheSchalter()): SpielerWuenscheStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** SAISONWECHSEL, SPIELTAG und LADEN: nur ein als neu angelegtes Spiel wird fortgeschrieben, ein laufendes bleibt unveraendert. */
export function stempleSpielerWuensche<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return stempleNurNeueSpiele(gameState, "spielerWuensche", kern.stemple);
}

/** NEUES SPIEL (einziger Weg nach `neu`). Rein und idempotent. */
export function stempleSpielerWuenscheNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return stempleNeuesSpielMarke(gameState, "spielerWuensche", kern.stemple, kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`. */
export function spielerWuenscheFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SpielerWuensche {
  return istNeuesSpielMit(gameState, "spielerWuensche") ? kern.fuer(gameState, matchdayId) : "alt";
}
