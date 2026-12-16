/**
 * FECHTEN PLANKE MIT WORTGEFECHT (15.12., Scheibe 1 von 4; Konzept `docs/design/fechten-varianten-15-12.md`, Reiter A und D, PR #2309; Bau `docs/design/fechten-planke-bau-15-12.md`).
 *
 * Chris 15.12. (Wortlaut): „wie wirken sich denn antworten aus ist das duell rein auf dem basiert was gesagt wird oder ist das ein bonus und es geht ums kaempfen?
 * weil die fechten attribute gelten ja weiterhin es muss also irgendwie passen. klar torment kann auch fuer beleidigungen genutzt werden dann haben die vllt
 * bessere sprueche drauf oder so“ -- „du kannst bauen, spielkonzept geht vor messung“.
 *
 * WAS DIE REGEL TUT (nur Rechnung, das Bild kommt mit Scheibe 3): Das Gefecht eines Bretts laeuft auf einer Planke mit fuenf Arealen. Jeder Treffer, der nicht
 * durch einen Doppeltreffer aufgehoben wird, schiebt die Front einen Schritt zum Ende des Getroffenen; wer drei Schritte schafft, gewinnt einen Durchgang, die
 * Front springt zurueck in die Mitte (Respawn vor dem Sieger). Das Brett gewinnt, wer mehr Durchgaenge hat, dann wer die Front weiter vorn stehen hat, sonst Remis.
 * Vor jedem Gang gibt es ein Wortgefecht (Spott gegen Konter, Spott aus Torment, Konter aus Awareness, Gunst der Menge, Platzhalter-Sprueche): der Sieger des Worts
 * verschiebt die Trefferchance seines Gangs um etwa +10 Punkte, der Verlierer um etwa -10. Das Wort ist ein Bonus, die Fechten-Attribute bleiben die Hauptsache.
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.fechtenPlanke`, Wechselliste der laufenden Saison); neues Spiel ab Saison 1, ein laufender
 * Spielstand ab dem naechsten Saisonwechsel; gebuchte Spieltage behalten ihre Regel. Der Motor liest sie aus dem Kader-Umschlag (`formatByDisciplineId.fechtenPlanke`),
 * nur der Wert "planke" reist mit; ohne das Feld rechnet Fechten Zeichen fuer Zeichen wie vorher (Fingerabdruck unveraendert).
 *
 * SCHALTER `OLY_FECHTEN_PLANKE` (Server; im Code leer = neue Regel, die compose-Datei setzt auf dem Server den Standard "alt" bis zur Freischaltung, Muster TDM):
 *   nicht gesetzt | "neu" | "an"                       neue Regel (neue Spiele ab Saison 1, laufende ab dem naechsten Saisonwechsel)
 *   "alt" | "aus" | "0" | "false" | "aus-sofort"      alter Stand (Treffer-Treppe mit Mensur); "aus-sofort" ist die Notbremse und gilt auch fuer gestempelte Spiele
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type FechtenPlanke = "alt" | "neu";

export type FechtenPlankeWechsel = RegelWechsel<FechtenPlanke>;

export type FechtenPlankeStempel = RegelStempel<FechtenPlanke>;

export const FECHTEN_PLANKE_VORGABE: FechtenPlanke = "neu";

const kern = definiereRegelStempel<FechtenPlanke>({
  feld: "fechtenPlanke",
  envName: "OLY_FECHTEN_PLANKE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: FECHTEN_PLANKE_VORGABE,
  // Laufende Spielstaende wechseln erst am Saisonwechsel (Regel-Stempel-Muster).
  neuErstAbSaisonwechsel: true,
  // Notbremsen-Woerter duerfen nie als "neu" gelesen werden.
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const fechtenPlankeSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function fechtenPlankeStempelNachLaden(gameState: RegelStempelQuelle, schalter: FechtenPlanke = fechtenPlankeSchalter()): FechtenPlankeStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.fechtenPlanke`. Rein und idempotent. */
export function stempleFechtenPlanke<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** NOTBREMSE: "aus-sofort" bzw. "alt-sofort" (Browser-Variable zuerst, dann Server) schaltet jeden Rechenweg sofort auf die Treffer-Treppe, auch fuer gestempelte Spiele. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_FECHTEN_PLANKE ?? process.env.OLY_FECHTEN_PLANKE ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function fechtenPlankeFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): FechtenPlanke {
  return notbremse() ? "alt" : kern.fuer(gameState, matchdayId);
}

/** Gilt die Planke an diesem Spieltag? */
export function fechtenPlankeAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return fechtenPlankeFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.fechtenPlanke = "planke"`); ohne Feld rechnet der Motor wie vorher. */
export function fechtenPlankeUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { fechtenPlanke?: "planke" } {
  return fechtenPlankeAktivFuer(gameState, matchdayId) ? { fechtenPlanke: "planke" } : {};
}
