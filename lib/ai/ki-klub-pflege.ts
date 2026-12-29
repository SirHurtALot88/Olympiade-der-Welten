/**
 * KI-KLUB-PFLEGE (29.12., Stempel `kiKlubPflege`, Doku `docs/regeln/ki-klub-pflege.md`): Training nach heutigem Stand, Talente halten, Fuehrungsfiguren holen.
 *
 * Kein Klub ist hier fest verdrahtet: wer Ausbildungsklub ist, sagt `getTeamDevelopmentTendency` (Profil, Identitaet, Sportchef). Rein, ohne Wuerfel.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { istEinsetzbar } from "@/lib/fatigue/fatigue-injury-service";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { getTeamDevelopmentTendency } from "@/lib/foundation/team-development-tendency";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { kiKlubPflegeAktivFuer } from "@/lib/resolve/ki-klub-pflege";
import { resolvePlayerPotentialScoreFromGameState } from "@/lib/scouting/player-attribute-ceiling-service";

export const KI_KLUB_PFLEGE = {
  /** Ab dieser Ausbildungs-Neigung (0 bis 1) gilt der Klub als Ausbildungsklub. */
  abNeigung: 0.5,
  /** Talent: bis zu diesem Alter und ab diesem Potenzial, hoechstens so viele je Klub. */
  talentBis: 23,
  /** Verdecktes Potenzial (`hiddenPotentialScore`); 70 ist etwa das obere Viertel der bis 23-Jaehrigen. */
  talentPotenzial: 70,
  talentKern: 3,
  /** Fuehrungsfigur ab diesem Fuehrungswert. */
  fuehrungAb: 70,
  /** Ab diesem Alter zahlt ein Ausbildungsklub fuer Mitlaeufer hoechstens dieses Vielfache des Marktwerts. */
  altAb: 28,
  altDeckel: 1.2,
  /** Vorrang in der Kaufliste: Talent, und Fuehrungsfigur solange dem Kader eine fehlt. */
  kaufTalent: 1.25,
  kaufFuehrung: 1.3,
  /** Training waehrend der Saison: ab so vielen Ausfaellen oder dieser mittleren Erschoepfung schont der ganze Klub. */
  schonAbAusfaellen: 2,
  schonAbErschoepfung: 45,
} as const;

/** Fuehrt die KI den Klub? Bewusst nicht `ki-merkliste.istKiTeam`: dieses Modul laeuft auch im Browser, die Merkliste zieht die Server-Persistenz nach. */
export function istPflegeKiKlub(gameState: GameState, teamId: string): boolean {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return false;
  return (getTeamControlSettings(gameState, teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai")) === "ai";
}

export function ausbildungsKlub(gameState: GameState, teamId: string): boolean {
  if (!kiKlubPflegeAktivFuer(gameState) || !istPflegeKiKlub(gameState, teamId)) return false;
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return false;
  const neigung = getTeamDevelopmentTendency({
    team,
    identity: gameState.teamIdentities.find((i) => i.teamId === teamId) ?? null,
    profile: getTeamStrategyProfile(gameState, teamId),
    gmArchetype: getTeamGeneralManager(gameState, teamId)?.profile?.archetype ?? null,
  }).score;
  return neigung >= KI_KLUB_PFLEGE.abNeigung;
}

export function istFuehrungsfigur(spieler: Player): boolean {
  return persoenlichkeitVon(spieler).werte.FUE >= KI_KLUB_PFLEGE.fuehrungAb;
}

export function istTalent(gameState: GameState, playerId: string): boolean {
  const alter = alterVonSpieler(gameState, playerId);
  if (alter == null || alter > KI_KLUB_PFLEGE.talentBis) return false;
  return (resolvePlayerPotentialScoreFromGameState({ gameState, playerId }) ?? 0) >= KI_KLUB_PFLEGE.talentPotenzial;
}

const kerne = new WeakMap<GameState, Map<string, Set<string>>>();

/** Die Talente, die ein Ausbildungsklub zum Kern zaehlt (ungern abgeben): die mit dem hoechsten Potenzial. */
export function talentKernIds(gameState: GameState, teamId: string): Set<string> {
  let jeTeam = kerne.get(gameState);
  if (!jeTeam) kerne.set(gameState, (jeTeam = new Map()));
  let ids = jeTeam.get(teamId);
  if (ids) return ids;
  ids = new Set();
  if (ausbildungsKlub(gameState, teamId)) {
    const potenzial = (id: string) => resolvePlayerPotentialScoreFromGameState({ gameState, playerId: id }) ?? 0;
    gameState.rosters
      .filter((r) => r.teamId === teamId && istTalent(gameState, r.playerId))
      .sort((a, b) => potenzial(b.playerId) - potenzial(a.playerId) || a.playerId.localeCompare(b.playerId))
      .slice(0, KI_KLUB_PFLEGE.talentKern)
      .forEach((r) => ids!.add(r.playerId));
  }
  jeTeam.set(teamId, ids);
  return ids;
}

export function istTalentKern(gameState: GameState, teamId: string, playerId: string): boolean {
  return talentKernIds(gameState, teamId).has(playerId);
}

/** Wie ein Ausbildungsklub Kaufziele sieht; fuer alle anderen Klubs `null`. */
export function kaufPflegeFuer(gameState: GameState, teamId: string): { gewicht: (spieler: Player) => number; zuTeuer: (spieler: Player, preis: number, marktwert: number) => boolean } | null {
  if (!ausbildungsKlub(gameState, teamId)) return null;
  const imKader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const fehltFuehrung = !gameState.players.some((p) => imKader.has(p.id) && istFuehrungsfigur(p));
  return {
    gewicht: (spieler) => {
      if (fehltFuehrung && istFuehrungsfigur(spieler)) return KI_KLUB_PFLEGE.kaufFuehrung;
      return istTalent(gameState, spieler.id) ? KI_KLUB_PFLEGE.kaufTalent : 1;
    },
    zuTeuer: (spieler, preis, marktwert) => {
      const alter = alterVonSpieler(gameState, spieler.id);
      if (alter == null || alter < KI_KLUB_PFLEGE.altAb || istFuehrungsfigur(spieler)) return false;
      return preis > marktwert * KI_KLUB_PFLEGE.altDeckel + 0.05;
    },
  };
}

/**
 * Grund-Intensitaet waehrend der Saison. Die Einstellung vom Saisonstart bleibt stehen, ausser sie ist "leicht": dann entscheidet der heutige Stand,
 * sonst schont ein Klub wegen der Vorsaison die ganze Saison.
 */
export function laufendeTrainingsBasis(gameState: GameState, teamId: string, gesetzt: "light" | "normal" | "hard"): "light" | "normal" | "hard" {
  if (gesetzt !== "light" || !kiKlubPflegeAktivFuer(gameState)) return gesetzt;
  const imKader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const kader = gameState.players.filter((p) => imKader.has(p.id));
  if (kader.length === 0) return gesetzt;
  const spieltag = gameState.matchdayState.matchdayId;
  const ausfaelle = kader.filter((p) => !istEinsetzbar(gameState, p.id, teamId, spieltag)).length;
  const erschoepfung = kader.reduce((s, p) => s + (p.fatigue ?? 0), 0) / kader.length;
  return ausfaelle >= KI_KLUB_PFLEGE.schonAbAusfaellen || erschoepfung >= KI_KLUB_PFLEGE.schonAbErschoepfung ? "light" : "normal";
}
