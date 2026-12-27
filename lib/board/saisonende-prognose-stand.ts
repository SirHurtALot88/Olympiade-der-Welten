/**
 * DER STAND, AUF DEM DIE VORSTANDSZIELE AM SAISONENDE ABGERECHNET WERDEN, als Vorschau.
 *
 * Erst wenn alle Spieltage gewertet sind: Vorher fehlen die noch kommenden Einnahmen je Spieltag (Tickets, Marketing, TV), und
 * die Vorschau läge um diesen Betrag daneben. Bis dahin gilt wie bisher der heutige Stand.
 *
 * Die Kassenziele (Cashpuffer-Rang, Gehaltsquote) messen die Kasse NACH Sponsor, Apron, Gebäuden und Kreditraten
 * (`cash-prize-apply-service`, Reihenfolge wie dort). Wer die Prognose auf der heutigen Kasse rechnet, zeigt ein Ziel als erreicht,
 * das beim Buchen kippt (27.12.: Finanzen +6,0, gebucht +3,1). Hier laufen dieselben Buchungsfunktionen auf einer Kopie im
 * Speicher; geschrieben wird nichts. Jeder Schritt ist in sich gesperrt: Was schon gebucht ist, wird nicht zweimal gebucht.
 */
import { ohneAltesArenaGebaeude } from "@/lib/arena/arena-gebaeude";
import type { GameState } from "@/lib/data/olyDataTypes";
import { computeTeamBeliebtheitFromGameState } from "@/lib/economy/team-beliebtheit";
import { getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { buildRows, resolveFacilityIncomeFaktor } from "@/lib/facilities/gebaeude-saisonbetraege";
import { istJeSpieltagSaison, ungebuchterAnteil } from "@/lib/finance/finanzen-je-spieltag";
import { applyLoanSettlement } from "@/lib/finance/loan-service";
import { applyApronSettlement } from "@/lib/season/apron-settlement-service";
import { applyFormCardPenaltyWithRerank } from "@/lib/season/form-card-penalty-service";
import { applySponsorSettlement } from "@/lib/sponsor/sponsor-settlement-service";

const merker = new WeakMap<GameState, GameState>();
/** Bricht Rückrufe ab, falls ein Buchungsschritt selbst nach der Vorstandsprognose fragt. */
let rechnet = false;

export function gameStateAmSaisonende(gameState: GameState): GameState {
  if (rechnet || !alleSpieltageGewertet(gameState)) return gameState;
  const bekannt = merker.get(gameState);
  if (bekannt) return bekannt;
  rechnet = true;
  try {
    const stand = rechne(gameState);
    merker.set(gameState, stand);
    return stand;
  } finally {
    rechnet = false;
  }
}

export function alleSpieltageGewertet(gameState: GameState): boolean {
  const seasonId = gameState.season.id;
  const ids = gameState.season.matchdayIds ?? [];
  const gewertet = new Set(
    (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === seasonId && r.status === "preview_applied").map((r) => r.matchdayId),
  );
  return ids.length > 0 && ids.every((id) => gewertet.has(id));
}

function mitGebaeuden(gameState: GameState): GameState {
  const seasonId = gameState.season.id;
  const gebucht = new Set(
    (gameState.seasonState.facilityEvents ?? [])
      .filter((e) => e.seasonId === seasonId && (e.source === "facility_upkeep_paid" || e.source === "facility_upkeep_unpaid" || e.source === "facility_income_collected"))
      .map((e) => e.teamId),
  );
  return {
    ...gameState,
    teams: gameState.teams.map((team) => {
      if (gebucht.has(team.teamId)) return team;
      const rest = istJeSpieltagSaison(gameState) ? ungebuchterAnteil(gameState, team.teamId) : 1;
      if (rest <= 0) return team;
      const rows = buildRows(
        ohneAltesArenaGebaeude(gameState, getTeamFacilityState(gameState, team.teamId)),
        team.cash ?? null,
        seasonId,
        computeTeamBeliebtheitFromGameState(gameState, team.teamId).value,
        resolveFacilityIncomeFaktor(gameState, team.teamId),
      );
      const netto = rows.reduce((sum, row) => sum + row.income - (row.status === "paid" ? row.upkeep : 0), 0);
      return netto === 0 ? team : { ...team, cash: Math.round(((team.cash ?? 0) + netto * rest) * 100) / 100 };
    }),
  };
}

function rechne(gameState: GameState): GameState {
  const seasonId = gameState.season.id;
  try {
    let stand = gameState;
    stand = applyFormCardPenaltyWithRerank(stand, seasonId).gameState;
    const sponsor = applySponsorSettlement({ gameState: stand, saveId: "prognose", phase: "season_end", execute: true, deductSalary: true, nurKasse: true });
    if (sponsor.applied) stand = sponsor.gameState;
    const apron = applyApronSettlement({ gameState: stand, saveId: "prognose", execute: true });
    if (apron.applied) stand = apron.gameState;
    stand = mitGebaeuden(stand);
    const kredite = applyLoanSettlement(stand, { execute: true, seasonId });
    if (kredite.applied) stand = kredite.gameState;
    // Am Saisonende sind die Einnahmen gebucht; erst dann gelten die Kassenziele nicht mehr als vorläufig.
    return {
      ...stand,
      seasonState: {
        ...stand.seasonState,
        cashPrizeApplyLogs: [
          ...(stand.seasonState.cashPrizeApplyLogs ?? []),
          { id: "prognose", seasonId } as NonNullable<GameState["seasonState"]["cashPrizeApplyLogs"]>[number],
        ],
      },
    };
  } catch (error) {
    // Nur Anzeige: ein Fehler in der Vorschau darf die GuV nicht kippen, dann gilt wie früher der heutige Stand.
    console.warn("[saisonende-prognose] Vorschau nicht berechenbar", error instanceof Error ? error.message : error);
    return gameState;
  }
}
