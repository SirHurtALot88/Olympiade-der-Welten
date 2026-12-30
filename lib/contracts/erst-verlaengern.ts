/**
 * ERST FRAGEN, DANN VERKAUFEN (Stempel `erstVerlaengern`, `docs/regeln/vertrags-mitte.md`): das Ausland bietet ab Spieltag 3, die KI fragt ihre
 * sechs Wertvollsten aber erst ab Spieltag 4, und wer nur ein Jahr bekaeme (Alter), den verlaengert erst der Saisonwechsel. Bis dahin ging jeder mit
 * auslaufendem Vertrag fuer jedes Gebot. Der Schutz gilt nur, solange eine Verlaengerung realistisch ist: reicht die Kasse oder das Gehaltsbudget nicht
 * fuer seine Forderung, geht er wie bisher an das Gebot, auch unter Marktwert (sonst ginge er am Saisonende ohne Abloese).
 */
import { klubPlanZeileFuer } from "@/lib/ai/klub-plan-lesen";
import { buildAiRenewalCashGate } from "@/lib/contracts/contract-renewal-service";
import { istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { istHaltenswert } from "@/lib/contracts/stamm-halten";
import { sprengtGehaltsbudget, VERTRAGS_MITTE, vertragsMitteFristenGelten } from "@/lib/contracts/vertrags-mitte";
import { abgabeMerker } from "@/lib/contracts/vertrags-mitte-merker";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { kasseVorSpieltagsbuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { erstVerlaengernFuer } from "@/lib/resolve/erst-verlaengern";

/** Kann der Klub seine Forderung tragen? Kassen-Tor der KI und Gehaltsbudget, ohne die teure Vertragsvorschau. */
function verlaengerungBezahlbar(gameState: GameState, teamId: string, eintrag: RosterEntry): boolean {
  const spieler = gameState.players.find((p) => p.id === eintrag.playerId);
  const jetzt = eintrag.salary ?? 0;
  const forderung = Math.max(jetzt, spieler?.salaryDemand ?? spieler?.displaySalary ?? jetzt);
  const team = gameState.teams.find((t) => t.teamId === teamId) ?? null;
  const kasse = buildAiRenewalCashGate({
    gameState,
    team: team ? { ...team, cash: kasseVorSpieltagsbuchungen(gameState, teamId, team.cash) } : null,
    teamId,
    currentSalary: jetzt,
    renewalSalary: forderung,
    playerId: eintrag.playerId,
    profile: getTeamStrategyProfile(gameState, teamId),
  });
  return kasse.canRenew && !sprengtGehaltsbudget(gameState, teamId, jetzt, forderung);
}

/**
 * Will der Klub diesen auslaufenden Leistungstraeger erst selbst behalten? Nur die sechs Wertvollsten, nie bei Kasse im Minus, nie nach einer Absage
 * (Abgabe-Merker, gescheiterte Verlaengerung, Freigabe, Klub-Plan „abgeben“). `rang` 1 = hoechster Marktwert im Kader.
 */
export function klubHaeltVorerstFest(gameState: GameState, teamId: string, eintrag: RosterEntry, rang: number): boolean {
  if ((rang > VERTRAGS_MITTE.STERN_RANG && !istHaltenswert(gameState, teamId, eintrag.playerId)) || erstVerlaengernFuer(gameState) !== "neu" || !vertragsMitteFristenGelten(gameState)) return false;
  if ((gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) < 0 || istFreigegeben(gameState, eintrag)) return false;
  const derselbe = (f: { teamId: string; playerId: string }) => f.teamId === teamId && f.playerId === eintrag.playerId;
  if (abgabeMerker(gameState).some(derselbe)) return false;
  if ((gameState.seasonState.gescheiterteVerlaengerungen ?? []).some((f) => f.seasonId === gameState.season.id && derselbe(f))) return false;
  if (klubPlanZeileFuer(gameState, teamId, eintrag.playerId)?.urteil === "abgeben") return false;
  return verlaengerungBezahlbar(gameState, teamId, eintrag);
}
