/**
 * SPIELER-BEZIEHUNGEN-REGEL (15.12., Scheibe B1 von 8; Konzept `docs/design/beziehungen-15-12.md`, PR #2329).
 *
 * Chris 15.12. (Wortlaut): „Bund = unser helles blau was wir nutzen nicht gelb! alles faengt bei 0 an ausser du hast aus den story texten was wie kiti kati dass die
 * geschwister sind die fangen bie Bund an“ -- „beziehung ja ist ok“.
 *
 * WAS DIE REGEL IST: der Schalter fuer das Buchen von Spieler-Beziehungen (`seasonState.spielerBeziehungen`, Datenkern in
 * `lib/beziehungen/spieler-beziehungen.ts`). In B1 hat sie KEINE Wirkung auf Entscheidungen, Moral oder Wertung; spaetere Scheiben (B2 buchen, B4 bis B7
 * Verhalten und Stimmung) fragen `spielerBeziehungenRegelAktivFuer(gameState, matchdayId)`. Bei "alt" wird nichts gebucht und nichts gelesen.
 * NICHT zu verwechseln mit `playerRelationshipEvents` (Spieler <-> Verein).
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.spielerBeziehungenRegel`, Wechselliste der laufenden Saison); neues Spiel ab Saison 1, ein
 * laufender Spielstand ab dem naechsten Saisonwechsel; gebuchte Spieltage behalten ihre Regel.
 *
 * SCHALTER `OLY_SPIELER_BEZIEHUNGEN` (Server; im Code leer = neue Regel, die compose-Datei setzt auf dem Server den Standard "alt" bis zur Freischaltung, Muster TDM):
 *   nicht gesetzt | "neu" | "an"                       neue Regel (neue Spiele ab Saison 1, laufende ab dem naechsten Saisonwechsel)
 *   "alt" | "aus" | "0" | "false" | "aus-sofort"      aus; "aus-sofort" ist die Notbremse und gilt auch fuer gestempelte Spiele
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SpielerBeziehungenRegel = "alt" | "neu";

export type SpielerBeziehungenRegelWechsel = RegelWechsel<SpielerBeziehungenRegel>;

export type SpielerBeziehungenRegelStempel = RegelStempel<SpielerBeziehungenRegel>;

export const SPIELER_BEZIEHUNGEN_REGEL_VORGABE: SpielerBeziehungenRegel = "neu";

const kern = definiereRegelStempel<SpielerBeziehungenRegel>({
  feld: "spielerBeziehungenRegel",
  envName: "OLY_SPIELER_BEZIEHUNGEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPIELER_BEZIEHUNGEN_REGEL_VORGABE,
  // Laufende Spielstaende wechseln erst am Saisonwechsel (Regel-Stempel-Muster).
  neuErstAbSaisonwechsel: true,
  // Notbremsen-Woerter duerfen nie als "neu" gelesen werden.
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const spielerBeziehungenRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function spielerBeziehungenRegelStempelNachLaden(
  gameState: RegelStempelQuelle,
  schalter: SpielerBeziehungenRegel = spielerBeziehungenRegelSchalter(),
): SpielerBeziehungenRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.spielerBeziehungenRegel`. Rein und idempotent. */
export function stempleSpielerBeziehungenRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** NOTBREMSE: "aus-sofort" bzw. "alt-sofort" (Browser-Variable zuerst, dann Server) schaltet jeden Rechenweg sofort ab, auch fuer gestempelte Spiele. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_SPIELER_BEZIEHUNGEN ?? process.env.OLY_SPIELER_BEZIEHUNGEN ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function spielerBeziehungenRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SpielerBeziehungenRegel {
  return notbremse() ? "alt" : kern.fuer(gameState, matchdayId);
}

/** Gelten Spieler-Beziehungen an diesem Spieltag (buchen und lesen)? */
export function spielerBeziehungenRegelAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return spielerBeziehungenRegelFuer(gameState, matchdayId) === "neu";
}
