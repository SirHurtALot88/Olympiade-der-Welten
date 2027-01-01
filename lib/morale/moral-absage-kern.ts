/**
 * WER SAUER IST, VERLAENGERT NICHT (01.01., Stempel `moralAbsage`, lib/resolve/moral-absage.ts). Fuer Mensch und KI gleich.
 *
 *   1. Absage unter der Charakter-Schwelle: Loyale 22, Ehrgeizige/Soeldner/Diven/Selbstverliebte 36, alle anderen 30.
 *   2. Absage auch mit offenem Wechselwunsch, solange die Moral noch unter der eigenen Wunsch-Schwelle liegt.
 *   3. Soeldner lassen sich mit viel Geld umstimmen (`SOELDNER_AUFSCHLAG`).
 *   4. Ueber den Saisonwechsel geht die Moral nur ein Stueck Richtung Mitte (`SOMMER`).
 *
 * Bewusst ohne Moral-Dienst, damit die Oberflaeche die Warnung laden kann.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { wechselwunschAktiv, wunschSchwelle } from "@/lib/morale/moral-verhalten";
import { moralAbsageFuer } from "@/lib/resolve/moral-absage";

export const ABSAGE_SCHWELLE = { treu: 22, ehrgeizig: 36, sonst: 30, vorwarnung: 6 } as const;
export const SOELDNER_AUFSCHLAG = 0.3;
/** Saisonwechsel im selben Klub: so viel Abstand zur Mitte (50) bleibt, und so stark zaehlt der alte Stand gegen den frisch gerechneten. */
export const SOMMER = { naeheZurAltenMoral: 0.8, gewicht: 0.75 } as const;

type Zuege = Pick<Player, "traitsPositive" | "traitsNegative">;

function zuege(player: Zuege): Set<string> {
  return new Set([...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map((t) => t.toLowerCase().replace(/[^a-z]/g, "")));
}

export function absageSchwelle(player: Zuege): number {
  const z = zuege(player);
  if (z.has("loyal")) return ABSAGE_SCHWELLE.treu;
  return ["ambitious", "mercenary", "egomaniac", "diva"].some((t) => z.has(t)) ? ABSAGE_SCHWELLE.ehrgeizig : ABSAGE_SCHWELLE.sonst;
}

export const istSoeldner = (player: Zuege) => zuege(player).has("mercenary");

/** Wuerde er bei dieser Moral nach der neuen Regel ablehnen? (Soeldner: nur gegen viel Geld.) */
export function lehntAb(gameState: GameState, player: Player, teamId: string, moral: number): boolean {
  return moral < absageSchwelle(player) || (wechselwunschAktiv(gameState, player.id, teamId) && moral < wunschSchwelle(player));
}

export type MoralWarnung = { stufe: "absage" | "unruhig"; kurz: string; hilfe: string };

/**
 * DIE WARNUNG fuer eigene Spieler (gespeicherte Moral vom letzten Spieltag). Erscheint auch schon, bevor die Regel in einem laufenden
 * Spiel gilt, dann mit „ab naechster Saison“. Nie fuer fremde Spieler aufrufen (verdeckte Moral).
 */
export function moralWarnung(gameState: GameState, teamId: string, playerId: string): MoralWarnung | null {
  const player = gameState.players.find((p) => p.id === playerId);
  const stand = gameState.playerMoraleState?.find((z) => z.playerId === playerId && z.teamId === teamId);
  if (!player || !stand) return null;
  const aktiv = moralAbsageFuer(gameState) === "neu";
  const soeldner = istSoeldner(player);
  const hilfe = `Mehr Einsätze, ein Gespräch oder ein gehaltenes Wort holen ihn zurück${soeldner ? ", oder viel Geld" : ""}.`;
  if (lehntAb(gameState, player, teamId, stand.morale)) {
    const was = soeldner ? "Bleibt nur für viel Geld" : "Will nicht verlängern";
    return { stufe: "absage", kurz: aktiv ? was : `Ab nächster Saison: ${was.toLowerCase()}`, hilfe };
  }
  if (stand.morale < absageSchwelle(player) + ABSAGE_SCHWELLE.vorwarnung || wechselwunschAktiv(gameState, playerId, teamId)) {
    return { stufe: "unruhig", kurz: "Wird unruhig", hilfe: `Sinkt die Laune weiter, verlängert er nicht. ${hilfe}` };
  }
  return null;
}
