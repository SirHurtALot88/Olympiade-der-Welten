/**
 * DRAFT_GEHALT_BODEN: haelt beim Ende des Startdrafts je Team die Gehaelter und den Gehalts-Spielraum fest (einmal, danach unveraendert).
 *
 * Spielraum = dieselbe Grenze wie im Draft (`draftGehaltSpielraum`): so viel zusaetzliches Jahresgehalt, wie die Kassen-Prognose bis Saisonende traegt
 * (`kassenPrognose().tief`, abzueglich der Abloese eines guenstigen Spielers, soweit der Transfertopf sie ueberhaupt freigibt): kein Klub laeuft dadurch ins Minus.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { gezahlteAbloesen, istErsteSaison, type DraftGehaltBodenTeam } from "@/lib/finance/draft-gehalt-boden";
import { kassenPrognose } from "@/lib/finance/saison-kredit";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { draftGehaltBodenAktivFuer } from "@/lib/resolve/draft-gehalt-boden";
import { kiGeldNutzenAktivFuer } from "@/lib/resolve/ki-geld-nutzen";

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** So viel Jahresgehalt kann ein Klub zusaetzlich binden, ohne bis Saisonende ins Minus zu laufen. */
export function draftGehaltSpielraum(gameState: GameState, teamId: string): number {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const reserve = Math.min(stand.kaderpflicht.billigAbloese ?? 0, stand.nochFrei);
  return r2(Math.max(0, kassenPrognose(gameState, teamId).tief - reserve));
}

export function draftGehaltBodenFuerTeam(gameState: GameState, teamId: string): DraftGehaltBodenTeam {
  const gehalt = gameState.rosters.filter((r) => r.teamId === teamId).reduce((summe, r) => summe + (r.salary ?? 0), 0);
  const umschichtung = berechneVorstandBudgetStand(gameState, teamId).umschichten.aktuell;
  return { gehalt: r2(gehalt), spielraum: draftGehaltSpielraum(gameState, teamId), umschichtung: r2(umschichtung), abloesen: r2(gezahlteAbloesen(gameState, teamId)) };
}

/**
 * Was vor oder im Startdraft umgeschichtet war, hatte dort keine Wirkung (gesperrt, `UMSCHICHT_IM_STARTDRAFT_GRUND`). Mit dem Draft-Ende faellt es weg,
 * sonst kuerzte oder verschoebe es danach doch noch die Toepfe. Nur bei der gemeinsamen Draft-Kasse (`kiGeldNutzen`); rein und idempotent.
 */
export function verwerfeDraftUmschichtung(gameState: GameState): GameState {
  const alle = gameState.seasonState?.vorstandBudget;
  if (!alle || !kiGeldNutzenAktivFuer(gameState)) return gameState;
  if (!Object.values(alle).some((z) => z.seasonId === gameState.season.id && z.umschichtung !== 0)) return gameState;
  const vorstandBudget = Object.fromEntries(Object.entries(alle).map(([id, z]) => [id, z.seasonId === gameState.season.id ? { ...z, umschichtung: 0 } : z]));
  return { ...gameState, seasonState: { ...gameState.seasonState, vorstandBudget } };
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
