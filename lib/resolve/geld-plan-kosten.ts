/**
 * REGEL GELD_PLAN_KOSTEN (26.12., Doku `docs/regeln/geld-rest.md`). Chris 24.12. (Ja zu Paket A8): „Vorstandsprämien auf den gemessenen Wert (rund 270 statt 390 C),
 * dazu Zinsen, Wartung, Ereignisse und Behandlung in den Plan.“ Mit `neu` plant die Geldregel ab Saison 2 die Vorstandsprämien mit dem gemessenen Wert und rechnet
 * die Nebenkosten der abgeschlossenen Saison (`lib/sponsors/geld-plan-nebenkosten.ts`) zum Soll der Einnahmen.
 *
 * Wirkt nur beim Rechnen der Vorab-Schaetzung und am Stichtag; ein eingefrorener Stichtag bleibt. Neue Spiele ab Saison 1 (Saison 1 rechnet unveraendert),
 * laufende Spiele ab dem naechsten Saisonwechsel.
 *
 * SCHALTER `OLY_GELD_PLAN_KOSTEN` (Server): leer | "neu" = neue Regel; "alt" | "aus" = ab dem naechsten Saisonwechsel die alte Planung.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GeldPlanKosten = "alt" | "neu";

export type GeldPlanKostenWechsel = RegelWechsel<GeldPlanKosten>;

export type GeldPlanKostenStempel = RegelStempel<GeldPlanKosten>;

export const GELD_PLAN_KOSTEN_VORGABE: GeldPlanKosten = "neu";

const kern = definiereRegelStempel<GeldPlanKosten>({
  feld: "geldPlanKosten",
  envName: "OLY_GELD_PLAN_KOSTEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GELD_PLAN_KOSTEN_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const geldPlanKostenSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function geldPlanKostenStempelNachLaden(gameState: RegelStempelQuelle, schalter: GeldPlanKosten = geldPlanKostenSchalter()): GeldPlanKostenStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.geldPlanKosten`. Rein und idempotent. */
export function stempleGeldPlanKosten<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function geldPlanKostenFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): GeldPlanKosten {
  return kern.fuer(gameState, matchdayId);
}
