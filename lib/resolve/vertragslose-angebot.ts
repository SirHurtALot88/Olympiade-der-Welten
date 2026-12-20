/**
 * REGEL VERTRAGSLOSE_ANGEBOT (20.12., Doku `docs/regeln/gehalts-markt.md`, Abschnitt „Vertragslose bieten sich selbst an“, Rechenkern `lib/contracts/selbstangebot.ts`).
 *
 * Anlass (Chris 20.12.): Wer nach dem Draft keinen Klub findet, soll nicht stur warten: Ein starker Spieler (Marktwert um 30) wartet ein Fenster ab, ein
 * schwacher geht frueher runter; wer gescoutet wurde, aber kein Angebot hat, oder bei dem die Verhandlung gescheitert ist, bietet sich passenden Teams selbst an
 * (bei unseren Teams als Postfach-Meldung mit seiner Forderung, bei Auslandsklubs als Gewicht in der Kaufentscheidung). Das hoechste Gebot bekommt den
 * Spieler nicht automatisch: die Einigung kann scheitern, dann ist der Naechste dran. Im Transfermarkt steht bei Vertragslosen die normale und die heutige Forderung.
 *
 * Gilt nur MIT dem Gehaltsmarkt (`vertragsloseAngebotAktivFuer`, der das Lernen am Markt liefert) und dem Oberschalter `OLY_VERHANDLUNG=neu`.
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.vertragsloseAngebot`); gebuchte Spieltage behalten ihren Wert.
 *
 * SCHALTER `OLY_VERTRAGSLOSE_ANGEBOT` (Server):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   alt (heutiges Verhalten)
 *   "neu" | "an"                                    neue Regel ab dem naechsten gewerteten Spieltag (neues Spiel: ab Saison 1)
 *   "alt-sofort"                                    NOTBREMSE: sofort und fuer jeden Spielstand alt
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { gehaltsMarktAktivFuer } from "@/lib/resolve/gehalts-markt";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";

export type VertragsloseAngebot = "alt" | "neu";

export type VertragsloseAngebotWechsel = RegelWechsel<VertragsloseAngebot>;

export type VertragsloseAngebotStempel = RegelStempel<VertragsloseAngebot>;

export const VERTRAGSLOSE_ANGEBOT_VORGABE: VertragsloseAngebot = "alt";

const kern = definiereRegelStempel<VertragsloseAngebot>({
  feld: "vertragsloseAngebot",
  envName: "OLY_VERTRAGSLOSE_ANGEBOT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERTRAGSLOSE_ANGEBOT_VORGABE,
  zusatzAltWoerter: ["alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vertragsloseAngebotSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function vertragsloseAngebotStempelNachLaden(gameState: RegelStempelQuelle, schalter: VertragsloseAngebot = vertragsloseAngebotSchalter()): VertragsloseAngebotStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.vertragsloseAngebot`. Rein und idempotent. */
export function stempleVertragsloseAngebot<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function vertragsloseAngebotFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VertragsloseAngebot {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_VERTRAGSLOSE_ANGEBOT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function vertragsloseAngebotNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERTRAGSLOSE_ANGEBOT"] ?? process.env["OLY_VERTRAGSLOSE_ANGEBOT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort";
}

/** Gilt die Regel? Oberschalter `verhandlungNeuFuer`, Gehaltsmarkt UND eigener Stempel; ohne Spielstand (null) immer alt. */
export function vertragsloseAngebotAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vertragsloseAngebotNotbremse()) return false;
  return verhandlungNeuFuer(gameState, matchdayId) && gehaltsMarktAktivFuer(gameState, matchdayId) && vertragsloseAngebotFuer(gameState, matchdayId) === "neu";
}
