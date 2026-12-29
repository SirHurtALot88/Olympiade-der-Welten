/**
 * „FAST AUSGEREIFT“ (29.12.): Hinweis VOR dem Kauf, dass nach dem Wissen des Klubs wenig Luft zum Potenzial bleibt. Reine Anzeige, keine Wertung,
 * auch für laufende Spiele.
 *
 * Anlass: Im Fünf-Saisons-Lauf blieben junge Spieler stehen, deren Stärke schon am Potenzial lag (die Wachstumsbremse misst Potenzial minus Stärke aus
 * den zwölf Attributen). Chris: Talente dürfen floppen, aber man soll es vorher ahnen können.
 *
 * NUR WISSEN DES KLUBS: oberes Ende der Potenzial-Spanne (`scout-potenzial.ts`, so breit wie sein Scouting) minus unteres Ende der Stärke-Spanne
 * (`sichtbarerBereich`). Selbst im besten Fall bleibt also höchstens `TALENT_REIFE_LUFT`. Wenig Wissen heißt breite Spanne und damit kein Hinweis;
 * unter `TALENT_REIFE_STUFE` erscheint nie einer. Der wahre Wert eines gewollten Flops wird nicht gelesen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { wachstumsStaerkeFuer } from "@/lib/foundation/potenzial-anzeige";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { scoutSpannenAktivFuer } from "@/lib/resolve/scout-spannen";
import { sichtbarerBereich } from "@/lib/scouting/scout-auftraege";
import { potenzialSpanneFuerSpieler } from "@/lib/scouting/scout-potenzial";
import { istEigenerSpieler, scoutSpannenStufeFuer } from "@/lib/scouting/scout-sicht";
import { getEffectiveScoutingLevel } from "@/lib/scouting/scouting-reveal-state";

/** Höchstens so viel Stärke (Skala des Potenzials) darf im besten Fall fehlen; ab 8 wächst ein Spieler ungebremst. */
export const TALENT_REIFE_LUFT = 8;
/** Ab dieser Wissensstufe (0 bis 5) wird überhaupt etwas gesagt, ab `SICHER` ohne „vermutlich“. */
export const TALENT_REIFE_STUFE = 2;
const SICHER_STUFE = 4;
/** Für Ältere ist fehlende Luft keine Nachricht. */
export const TALENT_REIFE_ALTER_BIS = 25;

export type TalentReife = { text: string; titel: string };

export function talentReifeFuer(gameState: GameState | null | undefined, teamId: string | null | undefined, playerId: string): TalentReife | null {
  if (!gameState || !teamId) return null;
  const alter = alterVonSpieler(gameState, playerId);
  // Spielstände ohne Alter (Regel aus) kennen keine Grenze.
  if (alter != null && alter > TALENT_REIFE_ALTER_BIS) return null;
  const player = gameState.players.find((p) => p.id === playerId);
  const staerke = wachstumsStaerkeFuer(gameState, playerId);
  if (!player || staerke == null) return null;
  const nebelAus = isScoutingNebelAus(gameState);
  const eigen = istEigenerSpieler(gameState, teamId, playerId);
  const stufe =
    eigen || nebelAus ? 5 : scoutSpannenAktivFuer(gameState) ? scoutSpannenStufeFuer(gameState, teamId, playerId) : getEffectiveScoutingLevel(gameState, teamId, playerId);
  if (stufe < TALENT_REIFE_STUFE) return null;
  const spanne = potenzialSpanneFuerSpieler(gameState, player, stufe >= 5 ? 100 : stufe * 20);
  const heute = sichtbarerBereich(Math.round(staerke), stufe, nebelAus);
  if (!spanne || spanne.bis - heute.von > TALENT_REIFE_LUFT) return null;
  return {
    text: stufe >= SICHER_STUFE ? "Fast ausgereift" : "Vermutlich fast ausgereift",
    titel: "Nach eurem Scouting liegt selbst das beste Potenzial nur knapp über der heutigen Stärke. Viel Zuwachs ist nicht mehr zu erwarten. Eine Schätzung, keine Garantie.",
  };
}
