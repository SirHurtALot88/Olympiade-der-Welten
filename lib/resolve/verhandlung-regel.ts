/**
 * REGEL VERHANDLUNG_REGEL (18.12.): Oberschalter des Transfer-Neubaus (Scheibe V0, Doku `docs/regeln/verhandlung.md`,
 * Konzept `gesamtkonzept.md` Abschnitt 13 und 18).
 *
 * Chris 18.12.: Verhandlungen und Transfers sollen ein grosser Teil der Olympiade werden (Football-Manager-Vorbild); der PM
 * baut in kleinen Scheiben. Jede Scheibe bekommt einen eigenen Stempel mit Rueckweg; DIESER Stempel ist die Notbremse ueber alle.
 * V0 hat KEINE eigene Spielwirkung. Seit 19.12. (Chris: "Wirtschaft an", Testen) ist die Vorgabe "neu": die Unterstempel greifen jetzt,
 * jeder mit seinem eigenen Rueckweg; Notbremse bleibt `alt-sofort`.
 * Die Unterstempel (`angebotVorgang`, `abloeseModell`, `spielerZusage`, ...) gelten spaeter nur, wenn `verhandlungNeuFuer` wahr ist.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.verhandlungRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_VERHANDLUNG` (Server):
 *   nicht gesetzt | "neu" | "an"          neu (Standard seit 19.12.)
 *   "alt" | "aus" | "0"                   alt (Rueckweg, heutiges Verhalten vor dem Neubau)
 *   "alt-sofort"                          NOTBREMSE: sofort und fuer jeden Spielstand alt, ohne Stempel zu fragen
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerhandlungRegel = "alt" | "neu";

export type VerhandlungRegelWechsel = RegelWechsel<VerhandlungRegel>;

export type VerhandlungRegelStempel = RegelStempel<VerhandlungRegel>;

export const VERHANDLUNG_REGEL_VORGABE: VerhandlungRegel = "neu";

const kern = definiereRegelStempel<VerhandlungRegel>({
  feld: "verhandlungRegel",
  envName: "OLY_VERHANDLUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERHANDLUNG_REGEL_VORGABE,
  zusatzAltWoerter: ["alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verhandlungRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function verhandlungRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: VerhandlungRegel = verhandlungRegelSchalter()): VerhandlungRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.verhandlungRegel`. Rein und idempotent. */
export function stempleVerhandlungRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function verhandlungRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VerhandlungRegel {
  return kern.fuer(gameState, matchdayId);
}

/**
 * NOTBREMSE `OLY_VERHANDLUNG=alt-sofort` (wie `OLY_VORSTAND_GESPRAECH=alt-sofort`: die einzige Stelle, die den Prozess fragt,
 * Notbremse, kein Normalbetrieb). Wirkt sofort fuer jeden Spielstand.
 */
export function verhandlungNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERHANDLUNG"] ?? process.env["OLY_VERHANDLUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort";
}

/** Gilt fuer diesen Spieltag der Transfer-Neubau? EINE Frage fuer alle Unterstempel (die Unterstempel lesen zusaetzlich ihren eigenen). */
export function verhandlungNeuFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  if (verhandlungNotbremse()) return false;
  return verhandlungRegelFuer(gameState, matchdayId) === "neu";
}
