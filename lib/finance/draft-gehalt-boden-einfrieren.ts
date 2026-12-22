/**
 * DRAFT_GEHALT_BODEN: haelt beim Ende des Startdrafts je Team die Gehaelter und den Kaderplatz-Zuschlag fest (einmal, danach unveraendert).
 *
 * Zuschlag = fehlende Plaetze bis zum Wunschkader x Gehalt eines Spielers aus dem Markt (derselbe Platzpreis wie bei der Kaderpflicht), hoechstens so viel,
 * wie die Kassen-Prognose bis Saisonende traegt (`kassenPrognose().tief`, abzueglich der Abloese eines guenstigen Spielers, soweit der Transfertopf sie ueberhaupt freigibt): kein Klub laeuft durch den Zuschlag ins Minus.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istErsteSaison, type DraftGehaltBodenTeam } from "@/lib/finance/draft-gehalt-boden";
import { kassenPrognose } from "@/lib/finance/saison-kredit";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { draftGehaltBodenAktivFuer } from "@/lib/resolve/draft-gehalt-boden";

const r2 = (wert: number) => Math.round(wert * 100) / 100;

export function draftGehaltBodenFuerTeam(gameState: GameState, teamId: string): DraftGehaltBodenTeam {
  const gehalt = gameState.rosters.filter((r) => r.teamId === teamId).reduce((summe, r) => summe + (r.salary ?? 0), 0);
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const kp = stand.kaderpflicht;
  const fehlt = Math.max(0, kp.kaderOpt - kp.kaderIst);
  const wunsch = fehlt * kp.platzGehalt;
  const traegt = wunsch > 0 ? Math.max(0, kassenPrognose(gameState, teamId).tief - Math.min(kp.billigAbloese ?? 0, stand.nochFrei)) : 0;
  return { gehalt: r2(gehalt), zuschlag: r2(Math.min(wunsch, traegt)), umschichtung: r2(stand.umschichten.aktuell) };
}

/** Rein und idempotent: tut nichts ohne Regel, ausserhalb von Saison 1, solange der Draft laeuft oder wenn der Stand schon steht. */
export function friereDraftGehaltBodenEin(gameState: GameState): GameState {
  if (!gameState?.seasonState || !istErsteSaison(gameState) || !draftGehaltBodenAktivFuer(gameState)) return gameState;
  const draft = gameState.seasonState.ligaDraft;
  if (!draft || draft.status !== "fertig") return gameState;
  if (gameState.seasonState.draftGehaltBodenStand?.seasonId === gameState.season.id) return gameState;
  const teams: Record<string, DraftGehaltBodenTeam> = {};
  for (const team of gameState.teams) teams[team.teamId] = draftGehaltBodenFuerTeam(gameState, team.teamId);
  return { ...gameState, seasonState: { ...gameState.seasonState, draftGehaltBodenStand: { seasonId: gameState.season.id, teams } } };
}
