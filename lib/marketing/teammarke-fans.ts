/**
 * TEAMMARKE NACH FANS (24.12., Wirtschafts-Gesamtpaket Scheibe 3, Stempel `seasonState.marketingRegel.teammarke: "fans"`).
 * Bisher kam die Teammarke allein aus dem umgekehrten Budget-Rang. Jetzt bleibt je Liga dieselbe Summe, sie wird zur Hälfte gleich verteilt und zur
 * Hälfte nach Fanbasis × Beliebtheit. Die Liga-Summe ändert sich also nicht, nur ihre Verteilung.
 */
import { computeTeamBeliebtheitFromGameState } from "@/lib/economy/team-beliebtheit";
import type { GameState } from "@/lib/data/olyDataTypes";
import { fanbasisVon } from "@/lib/facilities/geld-gebaeude-kontext";
import { budgetRangFuer, ligaStufeFuer } from "@/lib/marketing/marketing-kontext";
import { teammarkeAusRang } from "@/lib/marketing/marketing-modell";
import { getLeagueOf } from "@/lib/season/league-split";

/** Anteil der Liga-Summe, der gleich verteilt wird; der Rest geht nach Fanbasis × Beliebtheit. */
export const TEAMMARKE_GLEICH_ANTEIL = 0.5;

const merker = new WeakMap<GameState, Map<string, Map<string, number>>>();

function verteilungFuerKreis(gameState: GameState, teamId: string): Map<string, number> {
  const liga = getLeagueOf(gameState, teamId) ?? "";
  let jeLiga = merker.get(gameState);
  if (!jeLiga) merker.set(gameState, (jeLiga = new Map()));
  const bekannt = jeLiga.get(liga);
  if (bekannt) return bekannt;
  // Derselbe Kreis wie beim Budget-Rang: die eigene Liga, ohne Split alle.
  const kreis = gameState.teams.filter((t) => !liga || getLeagueOf(gameState, t.teamId) === liga);
  let summe = 0;
  const gewichte = kreis.map((t) => {
    const rang = budgetRangFuer(gameState, t.teamId);
    summe += teammarkeAusRang(ligaStufeFuer(gameState, t.teamId), rang.rang, rang.anzahl);
    return { teamId: t.teamId, gewicht: Math.max(0, fanbasisVon(gameState, t.teamId) * computeTeamBeliebtheitFromGameState(gameState, t.teamId).value) };
  });
  const gewichtSumme = gewichte.reduce((s, g) => s + g.gewicht, 0);
  const anteilGleich = gewichtSumme > 0 ? TEAMMARKE_GLEICH_ANTEIL : 1;
  const verteilung = new Map(
    gewichte.map((g) => [
      g.teamId,
      (anteilGleich * summe) / Math.max(1, kreis.length) + (gewichtSumme > 0 ? ((1 - anteilGleich) * summe * g.gewicht) / gewichtSumme : 0),
    ]),
  );
  jeLiga.set(liga, verteilung);
  return verteilung;
}

/** Teammarke je Saison in C nach Fans, mit den Werten von heute. */
export function teammarkeNachFansFuer(gameState: GameState, teamId: string): number {
  return Math.round((verteilungFuerKreis(gameState, teamId).get(teamId) ?? 0) * 100) / 100;
}
