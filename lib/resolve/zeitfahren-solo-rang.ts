/**
 * REGEL ZEITFAHREN_SOLO_RANG (02.01.). Fehler in der Solo-Wertung der Zeitfahr-Rundfahrt: die Punkte der LETZTEN Etappe gingen nach der Reihenfolge
 * beim Ueberfahren der Linie statt nach der Etappenzeit (bei versetztem Start nicht dasselbe). Neu: jede Etappe zaehlt nach Etappenzeit, Gesamtrang
 * nach Summe der Etappenpunkte, Gleichstand nach Gesamtzeit; der Endstand zeigt die Etappenpunkte. Team-Wertung (Gesamtzeit) ist nicht betroffen.
 * Motor: `arena-engine/61-12-zeitfahren-rundfahrt.js`, Umschlag `formatByDisciplineId.zeitfahrenSoloRang="neu"`; ohne Feld rechnet der Motor wie vorher.
 *
 * Gezeigt = gebucht: die Regel steht im Spielstand (`seasonState.zeitfahrenSoloRang`); gebuchte Spieltage behalten ihren Wert.
 * LAUFENDE SPIELE: eine Zeile, `ZEITFAHREN_SOLO_RANG_AUCH_LAUFENDE_SPIELE` (true = ab dem naechsten nicht gewerteten Spieltag, false = nur neue Spiele).
 * Rueckweg `OLY_ZEITFAHREN_SOLO_RANG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ZeitfahrenSoloRang = "alt" | "neu";

export type ZeitfahrenSoloRangWechsel = RegelWechsel<ZeitfahrenSoloRang>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (trennt neue von laufenden Spielen). */
export type ZeitfahrenSoloRangStempel = RegelStempel<ZeitfahrenSoloRang> & { ursprung?: "neu" };

/** DIE EINE ZEILE: gilt der Fix auch in laufenden Spielen? Chris 02.01.: "Nur in neuen Spielen". */
export const ZEITFAHREN_SOLO_RANG_AUCH_LAUFENDE_SPIELE: boolean = false;

export const ZEITFAHREN_SOLO_RANG_VORGABE: ZeitfahrenSoloRang = "neu";

const kern = definiereRegelStempel<ZeitfahrenSoloRang>({
  feld: "zeitfahrenSoloRang",
  envName: "OLY_ZEITFAHREN_SOLO_RANG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ZEITFAHREN_SOLO_RANG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const zeitfahrenSoloRangSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { zeitfahrenSoloRang?: ZeitfahrenSoloRangStempel | null } | null };

function istNeuesSpielMitRegel(gameState: Quelle): boolean {
  return gameState?.seasonState?.zeitfahrenSoloRang?.ursprung === "neu";
}

function wirksamerSchalter(gameState: Quelle, auchLaufende: boolean): ZeitfahrenSoloRang {
  return auchLaufende || istNeuesSpielMitRegel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<ZeitfahrenSoloRang> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: ZeitfahrenSoloRangStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const vorher = gameState.seasonState.zeitfahrenSoloRang;
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, zeitfahrenSoloRang: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt den Stempel; gebuchte Spieltage bleiben "alt". Rein und idempotent. */
export function stempleZeitfahrenSoloRang<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(
  gameState: T,
  auchLaufende: boolean = ZEITFAHREN_SOLO_RANG_AUCH_LAUFENDE_SPIELE,
): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle, auchLaufende)), istNeuesSpielMitRegel(quelle));
}

/** NEUES SPIEL: stempelt ab Saison 1 und merkt den Ursprung. Rein und idempotent. */
export function stempleZeitfahrenSoloRangNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()), kern.schalter() === "neu");
}

/** NOTBREMSE: "alt-sofort" bzw. "aus-sofort" schaltet sofort ab, auch fuer gestempelte Spiele. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_ZEITFAHREN_SOLO_RANG ?? process.env.OLY_ZEITFAHREN_SOLO_RANG ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle). */
export function zeitfahrenSoloRangFuer(gameState: Quelle, matchdayId?: string | null, auchLaufende: boolean = ZEITFAHREN_SOLO_RANG_AUCH_LAUFENDE_SPIELE): ZeitfahrenSoloRang {
  if (notbremse()) return "alt";
  const stempel = gameState?.seasonState?.zeitfahrenSoloRang;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  if (!auchLaufende && !istNeuesSpielMitRegel(gameState)) return "alt";
  return kern.fuer(gameState, matchdayId);
}

/** Kader-Umschlag (Zeitfahren und "alle"): nur die neue Regel reist mit, sonst bleibt er byte-gleich. */
export function zeitfahrenSoloRangUmschlag(gameState: Quelle, matchdayId?: string | null): { zeitfahrenSoloRang?: "neu" } {
  return zeitfahrenSoloRangFuer(gameState, matchdayId) === "neu" ? { zeitfahrenSoloRang: "neu" } : {};
}
