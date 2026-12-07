/**
 * REGEL BAUZEIT (07.12.): Gebaeude-Ausbauten dauern, und je hoeher die Stufe, desto laenger.
 *
 * ANLASS, Chris am 07.12.: „bitte bei den gebaeuden noch eine bauzeit mit einbauen je hoeher die stufe desto laenger dauert es“.
 * Doku: docs/design/bauzeit-07-12.md, Regeltext in docs/regeln/wirtschaft.md.
 *
 * WAS DER STEMPEL SCHALTET: ob ein Ausbau Bauzeit hat (Tabelle `BAUZEIT_SPIELTAGE` in `lib/facilities/facility-bauzeit.ts`: Stufe 1 bis 5
 * = 1/2/3/5/7 gebuchte Spieltage). „neu“: bezahlt wird beim Baubeginn, Wirkung und Unterhalt der neuen Stufe gelten erst ab Fertigstellung.
 * „alt“: der Ausbau ist sofort fertig wie bisher. Ein schon laufender Bau wird beim naechsten Buchen fertig, sobald der Stempel „alt“
 * zeigt (Rueckweg) oder die Notbremse greift. Die Arena-Ausbauten (Steh, Sitz, Loge) haben in dieser Regel KEINE Bauzeit.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.bauzeitRegel`); gebuchte Spieltage
 * behalten ihren Wert. Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem naechsten gewerteten Spieltag; Bauten, die vor dem Stempel
 * fertig wurden, bleiben unberuehrt (sie waren sofort fertig).
 *
 * SCHALTER `OLY_BAUZEIT` (nur Server, compose + `deploy/hetzner/.env`):
 *   nicht gesetzt | "neu" | "an"      Bauzeit (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder sofort fertig; laufende Bauten werden beim naechsten Buchen fertig
 *   "aus-sofort"                      NOTBREMSE: keine neue Bauzeit mehr, laufende Bauten sind beim naechsten Buchen fertig
 * Jeder Rechenweg fragt `bauzeitWirktFuer(gameState)`, nie die Variable.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type BauzeitRegel = "alt" | "neu";

export type BauzeitRegelWechsel = RegelWechsel<BauzeitRegel>;

export type BauzeitRegelStempel = RegelStempel<BauzeitRegel>;

export const BAUZEIT_REGEL_VORGABE: BauzeitRegel = "neu";

const kern = definiereRegelStempel<BauzeitRegel>({
  feld: "bauzeitRegel",
  envName: "OLY_BAUZEIT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: BAUZEIT_REGEL_VORGABE,
  // Gebaeude gibt es in jedem Spielmodus.
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const bauzeitRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function bauzeitRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: BauzeitRegel = bauzeitRegelSchalter()): BauzeitRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.bauzeitRegel`. Rein und idempotent. */
export function stempleBauzeitRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function bauzeitRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): BauzeitRegel {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_BAUZEIT=aus-sofort` (wie `OLY_TRANSFER_BILANZ=aus-sofort` die einzige Stelle, die den Prozess fragt). */
export function bauzeitNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_BAUZEIT"] ?? process.env["OLY_BAUZEIT"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort";
}

/** Haben Ausbauten fuer diesen Spielstand Bauzeit? Stempel „neu“ und keine Notbremse. Die Antwort kommt aus dem Spielstand. */
export function bauzeitWirktFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  if (bauzeitNotbremse()) return false;
  return bauzeitRegelFuer(gameState, matchdayId) === "neu";
}
