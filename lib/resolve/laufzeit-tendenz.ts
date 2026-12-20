/**
 * REGEL LAUFZEIT_TENDENZ (20.12., Doku `docs/regeln/laufzeit-tendenz.md`, Rechnung `lib/contracts/laufzeit-tendenz.ts`).
 *
 * Chris 20.12.: Der Spieler hat eine TENDENZ zur Laufzeit statt eines harten Schnitts. „Du kannst das in Anführungszeichen überschreiben,
 * wenn du ihm mehr bietest oder ein cooles Team hast“; Front- und Backloaded bleiben. Heute lehnt der Spieler ab, sobald das Angebot zwei
 * oder mehr Saisons unter seiner Mindestlaufzeit liegt, kein Geld rettet das. Neu: keine harte Ablehnung durch die Laufzeit, der Preis steigt
 * stufenweise, und Team-Fit und Teamruf verschieben sein Fenster und senken oder heben den Aufschlag. UNTERSTEMPEL unter `verhandlungRegel`:
 * wirkt nur, wenn `verhandlungNeuFuer` wahr UND dieser Stempel "neu" ist (und die Laufzeit-Forderung selbst gilt).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.laufzeitTendenz`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_LAUFZEIT_TENDENZ` (Server):
 *   nicht gesetzt | "neu" | "an"      Tendenz statt harter Ablehnung (Standard seit 20.12.; nur zusammen mit `OLY_VERHANDLUNG=neu`)
 *   "alt" | "aus" | "0" | "false"     Rueckweg: ab dem naechsten gewerteten Spieltag wieder die harte Ablehnung (Notbremse: `OLY_VERHANDLUNG=alt-sofort`)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type LaufzeitTendenz = "alt" | "neu";

export type LaufzeitTendenzWechsel = RegelWechsel<LaufzeitTendenz>;

export type LaufzeitTendenzStempel = RegelStempel<LaufzeitTendenz>;

export const LAUFZEIT_TENDENZ_VORGABE: LaufzeitTendenz = "neu";

const kern = definiereRegelStempel<LaufzeitTendenz>({
  feld: "laufzeitTendenz",
  envName: "OLY_LAUFZEIT_TENDENZ",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LAUFZEIT_TENDENZ_VORGABE,
  zusatzAltWoerter: ["alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const laufzeitTendenzSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function laufzeitTendenzStempelNachLaden(gameState: RegelStempelQuelle, schalter: LaufzeitTendenz = laufzeitTendenzSchalter()): LaufzeitTendenzStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.laufzeitTendenz`. Rein und idempotent. */
export function stempleLaufzeitTendenz<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function laufzeitTendenzFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): LaufzeitTendenz {
  return kern.fuer(gameState, matchdayId);
}

/**
 * Gilt die Regel? EINE Frage fuer alle Rechenstellen. UNTERSTEMPEL: wirkt nur, wenn der Oberschalter `verhandlungNeuFuer` wahr UND dieser
 * Stempel "neu" ist; ohne Spielstand (null) immer aus.
 */
export function laufzeitTendenzAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || !verhandlungNeuFuer(gameState, matchdayId)) return false;
  return laufzeitTendenzFuer(gameState, matchdayId) === "neu";
}
