/**
 * REGEL KAUF_MIT_ABFINDUNG (28.12., Doku `docs/regeln/ausland-markt.md`). Anlass: Wirtschaftstest 28.12., im Ausland 1.473 C Abfindungen in einer Saison; die Kaufpruefung rechnete sie
 * nicht mit, und die Haelfte der Aufloesungen brachte weniger als 15 % besseren Ersatz. Mit `neu` muss ein Auslandsklub Abloese bzw. Handgeld PLUS Abfindung fuer den Abgegebenen
 * bezahlen koennen, und der Zugewinn an Marktwert muss diese Zusatzkosten wert sein. Laesst sich der Abgegebene verkaufen (auch zum Reservisten-Preis), faellt keine Abfindung an.
 *
 * Gilt ab dem Saisonwechsel (neue Spiele ab Saison 1), nur zusammen mit `geldKreislauf`.
 *
 * SCHALTER `OLY_KAUF_MIT_ABFINDUNG` (Server): leer | "neu" = neue Regel; "alt" | "aus" = ab dem naechsten Saisonwechsel die alte Kaufpruefung.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaufMitAbfindung = "alt" | "neu";

export type KaufMitAbfindungWechsel = RegelWechsel<KaufMitAbfindung>;

export type KaufMitAbfindungStempel = RegelStempel<KaufMitAbfindung>;

export const KAUF_MIT_ABFINDUNG_VORGABE: KaufMitAbfindung = "neu";

const kern = definiereRegelStempel<KaufMitAbfindung>({
  feld: "kaufMitAbfindung",
  envName: "OLY_KAUF_MIT_ABFINDUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAUF_MIT_ABFINDUNG_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaufMitAbfindungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kaufMitAbfindungStempelNachLaden(gameState: RegelStempelQuelle, schalter: KaufMitAbfindung = kaufMitAbfindungSchalter()): KaufMitAbfindungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kaufMitAbfindung`. Rein und idempotent. */
export function stempleKaufMitAbfindung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kaufMitAbfindungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KaufMitAbfindung {
  return kern.fuer(gameState, matchdayId);
}
