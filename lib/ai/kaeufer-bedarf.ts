/**
 * SPEZIALISTEN FUER UNSERE KI-KLUBS (22.12., Stempel `kaufBedarf`, Doku `docs/regeln/kauf-bedarf.md`): liegt ein Klub in POW, SPE, MEN oder SOC unter seiner Liga,
 * ruecken Spieler, die diesen Wert anheben, in seiner Zielliste nach vorn. Nur eine Gewichtung: ob sich der Kauf lohnt und bezahlbar ist, entscheidet weiter die
 * Kaeufer-Rechnung (`kaeufer-gebot.ts`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { kaufBedarfAktivFuer } from "@/lib/resolve/kauf-bedarf";
import { kernLuecken, ligaMedianKern, BEDARF_REGELN, type SpielerBild } from "@/lib/schatten/bedarf";
import { fremdeBilder } from "@/lib/schatten/fremde-werte";
import { getLeagueOf } from "@/lib/season/league-split";

/** So viel mehr zaehlt ein Ziel, das eine Luecke schliesst. */
export const SPEZIALIST_GEWICHT = 1.5;

/** Faktor je Ziel (1 = kein Spezialist fuer diesen Klub). Ohne Regel immer 1. */
export function spezialistGewichtFuer(gameState: GameState, teamId: string): (playerId: string) => number {
  if (!kaufBedarfAktivFuer(gameState)) return () => 1;
  const bild = fremdeBilder(gameState);
  const kaderVon = (id: string): SpielerBild[] => gameState.rosters.filter((r) => r.teamId === id).flatMap((r) => bild(teamId, r.playerId) ?? []);
  const liga = getLeagueOf(gameState, teamId);
  const median = ligaMedianKern(gameState.teams.filter((t) => getLeagueOf(gameState, t.teamId) === liga).map((t) => kaderVon(t.teamId)));
  const luecken = kernLuecken(kaderVon(teamId), median).slice(0, BEDARF_REGELN.kernJeFenster);
  if (luecken.length === 0) return () => 1;
  return (playerId) => {
    const s = bild(teamId, playerId);
    return s && luecken.some((l) => s.kern[l.kern] > l.ab) ? SPEZIALIST_GEWICHT : 1;
  };
}
