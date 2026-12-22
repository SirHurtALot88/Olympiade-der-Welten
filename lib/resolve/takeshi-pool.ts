/**
 * TAKESHI-POOL (18.12., Scheibe 3b; Konzept und Bau `docs/design/takeshi-iso-bau-18-12.md`, Rechen-Kern `tkPoolRennen` in arena-engine/63-11-takeshi-mechanik.js).
 *
 * WAS DIE REGEL IST: Takeshi als Pool-Disziplin (Hindernis-Pool O01 bis O04, Zeit je Station aus Werten, Fehlversuche, Nerven, Wartezeit, Hilfe, Weg-Wahl,
 * Zielzeit, Platz) statt des heutigen Bahn-Chassis-Rennens. In dieser Scheibe ist NUR der Stempel angelegt: der Motor-Leser `tkPoolAn()` liest
 * `echterKader.formatByDisciplineId.takeshiPool === "pool"`; seit Scheibe 6 (22.12.) laeuft dann das Iso-Rennen mit `tkPoolRennen` (arena-engine/63-12-takeshi-live.js).
 *
 * STANDARD IM CODE AUS (auf dem Server setzt die compose-Datei "pool"): leer = "alt" = das heutige Takeshi, Zeichen fuer Zeichen unveraendert (Fingerabdruck GESAMT und Eingabe-Hash des Vorlaufs bleiben bitgleich).
 * Die Regel gilt nur fuer die Disziplin `takeshis-castle`; nur der Wert "pool" reist im Kader-Umschlag und im Eingabe-Hash mit.
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.takeshiPool`, Wechselliste der laufenden Saison); neues Spiel ab Saison 1 (Standard "alt", also
 * faktisch aus), ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel; gebuchte Spieltage behalten ihre Regel. Jeder Rechenweg fragt `takeshiPoolFuer(gameState)`,
 * nie `process.env`.
 *
 * SCHALTER `OLY_TAKESHI_POOL` (nur Server; Browser-Variante `NEXT_PUBLIC_OLY_TAKESHI_POOL` wird nicht gesetzt):
 *   nicht gesetzt | leer                                  "alt" (Standard: aus)
 *   "pool" | "neu" | "an" | "ein" | "1" | "true" | "ja" | "on"   Pool-Disziplin (neue Spiele ab Saison 1, laufende ab dem naechsten Saisonwechsel)
 *   "alt" | "aus" | "0" | "false" | "nein" | "off" | "standard"  "alt" (Rueckweg ab dem naechsten gewerteten Spieltag)
 *   "alt-sofort" | "aus-sofort"                           Notbremse: jeder Rechenweg rechnet sofort "alt", auch gestempelte Spiele
 *   JEDER ANDERE TEXT (Tippfehler)                        "alt" -- ein unbekanntes Wort schaltet den Pool NIE versehentlich ein (strenge Lesart des Kerns, `neuWoerter`)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TakeshiPool = "alt" | "pool";

export type TakeshiPoolWechsel = RegelWechsel<TakeshiPool>;

export type TakeshiPoolStempel = RegelStempel<TakeshiPool>;

/** Standard AUS: ohne Schalter bleibt Takeshi das heutige. */
export const TAKESHI_POOL_VORGABE: TakeshiPool = "alt";

/** Die einzige Disziplin, auf die die Regel wirkt. */
export const TAKESHI_POOL_DISZIPLIN = "takeshis-castle";

const kern = definiereRegelStempel<TakeshiPool>({
  feld: "takeshiPool",
  envName: "OLY_TAKESHI_POOL",
  altWert: "alt",
  neuWert: "pool",
  vorgabe: TAKESHI_POOL_VORGABE,
  // Strenge Lesart: nur diese Woerter schalten den Pool ein; ein Tippfehler bedeutet "alt".
  neuWoerter: ["pool", "neu", "an", "ein", "1", "true", "ja", "on"],
  // Laufende Spielstaende wechseln erst am Saisonwechsel (Regel-Stempel-Muster).
  neuErstAbSaisonwechsel: true,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const takeshiPoolSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function takeshiPoolStempelNachLaden(gameState: RegelStempelQuelle, schalter: TakeshiPool = takeshiPoolSchalter()): TakeshiPoolStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.takeshiPool`. Rein und idempotent. */
export function stempleTakeshiPool<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** NOTBREMSE: "alt-sofort" bzw. "aus-sofort" (Browser-Variable zuerst, dann Server) schaltet jeden Rechenweg sofort auf das heutige Takeshi, auch fuer gestempelte Spiele. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_TAKESHI_POOL ?? process.env.OLY_TAKESHI_POOL ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner, Eingabe-Hash und Motor). */
export function takeshiPoolFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TakeshiPool {
  return notbremse() ? "alt" : kern.fuer(gameState, matchdayId);
}

/** Gilt der Pool an diesem Spieltag? */
export function takeshiPoolAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return takeshiPoolFuer(gameState, matchdayId) === "pool";
}

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.takeshiPool = "pool"`); ohne Feld rechnet Takeshi wie vorher. */
export function takeshiPoolUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { takeshiPool?: "pool" } {
  return takeshiPoolAktivFuer(gameState, matchdayId) ? { takeshiPool: "pool" } : {};
}
