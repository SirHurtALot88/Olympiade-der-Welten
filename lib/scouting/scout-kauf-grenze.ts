/**
 * WAS DIE KASSE HEUTE AN ABLÖSE HERGIBT (Scout-Note, 24.12.): im laufenden Liga-Draft dieselbe Grenze wie „zu teuer“ am Brett
 * (Kasse minus Reserve für die Pflichtplätze, ab dem Pflichtkader auch der Transfertopf), sonst Kasse und Vorstands-Freigabe wie
 * im Kaufweg. Reine Anzeige, keine Sperre.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { pflichtReserve } from "@/lib/draft/liga-draft-dienst";
import { abloeseGrenze, kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";

export function scoutKasseFreiFuer(gameState: GameState, teamId: string): number {
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const kader = (gameState.rosters ?? []).filter((r) => r.teamId === teamId).length;
  const rahmen = kaufRahmen(gameState, teamId);
  const draft = gameState.seasonState?.ligaDraft;
  if (draft && draft.saisonId === gameState.season.id && draft.status !== "fertig" && draft.teams?.[teamId]) {
    const unterPflicht = !rahmen.gedeckelt || kader < rahmen.pflichtKader;
    const vorstand = unterPflicht ? Number.POSITIVE_INFINITY : Math.max(rahmen.abloeseFrei, rahmen.grenzeFuer(kader, 0, 0).fee);
    return Math.max(0, Math.min(vorstand, kasse - pflichtReserve(gameState, teamId, draft.regeln.minKader)));
  }
  return Math.max(0, Math.min(kasse, abloeseGrenze(rahmen, kader, true)));
}
