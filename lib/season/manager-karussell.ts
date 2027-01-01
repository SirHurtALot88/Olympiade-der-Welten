/**
 * MANAGER_KARUSSELL (27.12.): Entlassung und Neueinstellung mitten in der Saison, nur KI-Klubs.
 * Stempel und Schalter: lib/resolve/manager-karussell.ts. Wechsel zum Saisonstart: lib/foundation/team-general-managers.ts.
 *
 * Auslöser (mindestens eines): Saisonziel klar verfehlt, Negativserie, Kasse im Minus. Vorstandsvertrauen erhöht den Druck.
 * Bremsen: erst ab Spieltag 5, nie am letzten, höchstens ein Wechsel je Spieltag und je Klub und Saison, höchstens ein
 * Achtel der Klubs je Saisonmitte. Kein Würfel je Aufruf: derselbe Spielstand ergibt immer dieselbe Entscheidung.
 */
import { istReinerKiKlub } from "@/lib/ai/ki-delegierte-transfers";
import type { GameState, ManagerEntlassungsGrund, ManagerWechselEintrag, TeamIdentity } from "@/lib/data/olyDataTypes";
import { buildResolvedTeamIdentities } from "@/lib/foundation/team-identity-settings";
import {
  applyGeneralManagerIdentityEffect,
  applyGeneralManagerStrategyProfileEffect,
  getTeamGeneralManager,
  resolveGmInfluencePct,
  waehleNachfolgeGm,
} from "@/lib/foundation/team-general-managers";
import { createDefaultTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { kaderMinExtraFuer, kaderOptUntergrenze, kaderPlusFuer } from "@/lib/resolve/kader-regel";
import { managerKarussellAktiv } from "@/lib/resolve/manager-karussell";
import { getLeagueOf } from "@/lib/season/league-split";

export const KARUSSELL = {
  abSpieltag: 5,
  serieSpieltage: 5,
  /** So viele Klubs am Ende der Formtabelle einer Liga stecken in der Negativserie. */
  serieLetzte: 3,
  /** Ab so vielen Plätzen hinter dem Saisonziel gilt es als klar verfehlt. */
  zielAbstand: 5,
  schwelle: 3,
  /** Höchstanteil der Klubs, die je Saison mittendrin wechseln (40 Klubs: 5). */
  anteilMitte: 0.125,
} as const;

export type KarussellBewertung = {
  teamId: string;
  punkte: number;
  schwelle: number;
  grund: ManagerEntlassungsGrund;
};

function hash(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) h = Math.imul(h ^ value.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/** Punkte je Klub aus den letzten `KARUSSELL.serieSpieltage` gewerteten Spieltagen. */
function formPunkte(gameState: GameState, gewertet: number): Map<string, number> {
  const ids = new Set(gameState.season.matchdayIds.slice(Math.max(0, gewertet - KARUSSELL.serieSpieltage), gewertet));
  const resultIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === gameState.season.id && ids.has(r.matchdayId) && r.status === "preview_applied")
      .map((r) => r.id),
  );
  const punkte = new Map<string, number>();
  for (const z of gameState.seasonState.disciplineResults ?? []) {
    if (resultIds.has(z.matchdayResultId)) punkte.set(z.teamId, (punkte.get(z.teamId) ?? 0) + (z.teamPoints ?? 0));
  }
  return punkte;
}

function zielRang(gameState: GameState, teamId: string): number | null {
  const ziele = (gameState.seasonState.teamSeasonObjectives ?? []).filter(
    (o) => o.seasonId === gameState.season.id && o.teamId === teamId,
  );
  const ziel = ziele.find((o) => o.objectiveId === "expectation-rank") ?? ziele.find((o) => o.objectiveId.startsWith("sport-rank-"));
  const zahl = Number(String(ziel?.targetValue ?? "").match(/\d+/)?.[0]);
  if (zahl > 0) return zahl;
  return gameState.seasonState.standings[teamId]?.startplatz ?? null;
}

/** Wie heiß ist der Stuhl? Nur Klubs mit mindestens einem sichtbaren Anlass, stärkster Druck zuerst. Rein. */
export function bewerteManagerStuehle(gameState: GameState, gewertet: number): KarussellBewertung[] {
  const saisonId = gameState.season.id;
  const form = formPunkte(gameState, gewertet);
  // Formtabelle je Liga, schlechteste zuerst.
  const jeLiga = new Map<string, string[]>();
  for (const team of gameState.teams) {
    const liga = getLeagueOf(gameState, team.teamId) ?? "alle";
    jeLiga.set(liga, [...(jeLiga.get(liga) ?? []), team.teamId]);
  }
  const formPlatzVonUnten = new Map<string, number>();
  for (const ids of jeLiga.values()) {
    const sortiert = [...ids].sort((a, b) => (form.get(a) ?? 0) - (form.get(b) ?? 0) || a.localeCompare(b));
    // Gleiche Punkte zählen nach oben: nie mehr als drei Klubs je Liga in der Negativserie, ohne Ergebnisse keiner.
    for (const teamId of sortiert) formPlatzVonUnten.set(teamId, sortiert.filter((o) => (form.get(o) ?? 0) <= (form.get(teamId) ?? 0)).length);
  }

  const ergebnis: KarussellBewertung[] = [];
  for (const team of gameState.teams) {
    const { teamId } = team;
    if (team.humanControlled || !istReinerKiKlub(gameState, teamId)) continue;
    const current = gameState.seasonState.teamGeneralManagers?.[teamId];
    // Schonfrist: ein Wechsel je Klub und Saison, der Neue vom Saisonstart zählt mit.
    if (!current || current.changedSeasonId === saisonId) continue;
    if ((gameState.seasonState.managerWechsel ?? []).some((w) => w.seasonId === saisonId && w.teamId === teamId)) continue;

    const anlaesse: Array<{ grund: ManagerEntlassungsGrund; punkte: number }> = [];
    const rang = gameState.seasonState.standings[teamId]?.rank ?? null;
    const ziel = zielRang(gameState, teamId);
    if (rang != null && ziel != null && rang - ziel >= KARUSSELL.zielAbstand) {
      anlaesse.push({ grund: "board_objective_missed", punkte: Math.min(3, 1 + (rang - ziel - KARUSSELL.zielAbstand) * 0.25) });
    }
    const vonUnten = formPlatzVonUnten.get(teamId) ?? Number.POSITIVE_INFINITY;
    if (vonUnten <= KARUSSELL.serieLetzte) anlaesse.push({ grund: "losing_streak", punkte: vonUnten === 1 ? 2 : 1.5 });
    if ((team.cash ?? 0) < 0) anlaesse.push({ grund: "cash_crisis", punkte: 2 });
    if (anlaesse.length === 0) continue;

    const identity = gameState.teamIdentities.find((i) => i.teamId === teamId) ?? null;
    const vertrauen = Number(gameState.seasonState.boardConfidence?.[teamId]?.value ?? identity?.boardConfidence ?? 5);
    const punkte = anlaesse.reduce((s, a) => s + a.punkte, 0) + (vertrauen <= 3 ? 2 : vertrauen <= 4 ? 1 : 0);
    const schwelle = KARUSSELL.schwelle + ((identity?.harmony ?? 5) >= 8 ? 0.5 : 0) - ((identity?.ambition ?? 5) >= 8 ? 0.5 : 0);
    if (punkte < schwelle) continue;
    ergebnis.push({ teamId, punkte, schwelle, grund: [...anlaesse].sort((a, b) => b.punkte - a.punkte)[0]!.grund });
  }
  return ergebnis.sort((a, b) => b.punkte - b.schwelle - (a.punkte - a.schwelle) || a.teamId.localeCompare(b.teamId));
}

/**
 * Setzt den Nachfolger ein. Identität und Strategieprofil des Klubs werden ohne den alten Manager neu aufgebaut, damit der
 * Neue Einkauf, Kaderziel und Geldverhalten wirklich prägt und sich Einflüsse nicht stapeln.
 */
export function wechsleManager(
  gameState: GameState,
  input: { teamId: string; matchdayId: string; spieltag: number; grund: ManagerEntlassungsGrund },
): GameState {
  const team = gameState.teams.find((t) => t.teamId === input.teamId);
  const alt = getTeamGeneralManager(gameState, input.teamId);
  if (!team || !alt) return gameState;
  const kaderPlus = kaderPlusFuer(gameState);
  const kaderMinExtra = kaderMinExtraFuer(gameState);
  const [ohneManager] = buildResolvedTeamIdentities(
    [team],
    gameState.teamIdentities,
    gameState.seasonState.teamIdentityOverrides,
    kaderPlus,
    kaderMinExtra,
  ) as [TeamIdentity];
  const neu = waehleNachfolgeGm({
    team,
    seasonId: gameState.season.id,
    identity: ohneManager,
    alterGmId: alt.profile.gmId,
    vergebeneGmIds: Object.values(gameState.seasonState.teamGeneralManagers ?? {}).map((a) => a.gmId),
    wechsel: gameState.seasonState.managerWechsel ?? [],
  });
  const influencePct = resolveGmInfluencePct(ohneManager, true, true);
  const identity = applyGeneralManagerIdentityEffect(ohneManager, neu, influencePct);

  const gespeichert = gameState.seasonState.teamStrategyProfiles?.[input.teamId];
  let profile = gespeichert;
  if (gespeichert) {
    // Kaderziele behalten (sie tragen die Kader-Regel), aber den Zuschlag des alten Managers herausnehmen.
    const hatteAlten = gespeichert.strategyVersion?.includes(`+gm-v2:${alt.profile.gmId}`);
    profile = applyGeneralManagerStrategyProfileEffect(
      {
        ...createDefaultTeamStrategyProfile(team, ohneManager),
        rosterMinTarget: gespeichert.rosterMinTarget,
        rosterOptTarget: gespeichert.rosterOptTarget,
      },
      neu,
      influencePct,
      kaderPlus,
      kaderMinExtra,
    );
    // Das Kaderziel wandert nur um den Unterschied im Kaderwunsch beider Manager. Die Klammer bremst diesen Schritt,
    // zieht ein gespeichertes Ziel aber nie in die Gegenrichtung.
    const alterWert = gespeichert.rosterOptTarget;
    if (alterWert != null) {
      const schritt = neu.playerOptDelta - (hatteAlten ? alt.profile.playerOptDelta : 0);
      const unten = Math.min(alterWert, kaderOptUntergrenze(kaderPlus, kaderMinExtra));
      const oben = Math.max(alterWert, 14 + kaderPlus);
      profile = { ...profile, rosterOptTarget: Math.max(unten, Math.min(oben, Math.round(alterWert + schritt))) };
    }
  }

  const eintrag: ManagerWechselEintrag = {
    seasonId: gameState.season.id,
    matchdayId: input.matchdayId,
    spieltag: input.spieltag,
    teamId: input.teamId,
    alterGmId: alt.profile.gmId,
    neuerGmId: neu.gmId,
    grund: input.grund,
  };
  return {
    ...gameState,
    teamIdentities: gameState.teamIdentities.map((i) => (i.teamId === input.teamId ? identity : i)),
    seasonState: {
      ...gameState.seasonState,
      teamGeneralManagers: {
        ...gameState.seasonState.teamGeneralManagers,
        [input.teamId]: {
          teamId: input.teamId,
          gmId: neu.gmId,
          assignedSeasonId: gameState.season.id,
          influencePct,
          source: "board_replacement",
          previousGmId: alt.profile.gmId,
          changedSeasonId: gameState.season.id,
          changedMatchdayId: input.matchdayId,
          changedSpieltag: input.spieltag,
          dismissalReason: input.grund,
        },
      },
      ...(profile ? { teamStrategyProfiles: { ...gameState.seasonState.teamStrategyProfiles, [input.teamId]: profile } } : {}),
      managerWechsel: [...(gameState.seasonState.managerWechsel ?? []), eintrag],
    },
  };
}

/**
 * Spieltagsabschluss: höchstens eine Entlassung. Ohne Stempel, vor Spieltag 5, am letzten Spieltag oder ohne Anlass
 * dieselbe Referenz.
 */
export function managerKarussellNachSpieltag(
  gameState: GameState,
  input: { saveId: string; matchdayId: string; gewertet: number; naechster: number | null },
): GameState {
  if (!managerKarussellAktiv(gameState, input.matchdayId)) return gameState;
  if (input.naechster == null || input.gewertet < KARUSSELL.abSpieltag) return gameState;
  const saisonId = gameState.season.id;
  const bisher = (gameState.seasonState.managerWechsel ?? []).filter((w) => w.seasonId === saisonId && w.matchdayId != null);
  if (bisher.length >= Math.round(gameState.teams.length * KARUSSELL.anteilMitte)) return gameState;
  if (bisher.some((w) => w.matchdayId === input.matchdayId)) return gameState;
  for (const stuhl of bewerteManagerStuehle(gameState, input.gewertet)) {
    const chance = Math.max(0.06, Math.min(0.3, 0.06 + 0.08 * (stuhl.punkte - stuhl.schwelle)));
    const wurf = (hash(`${input.saveId}:${saisonId}:${input.matchdayId}:${stuhl.teamId}:karussell`) % 1000) / 1000;
    if (wurf >= chance) continue;
    return wechsleManager(gameState, {
      teamId: stuhl.teamId,
      matchdayId: input.matchdayId,
      spieltag: input.gewertet,
      grund: stuhl.grund,
    });
  }
  return gameState;
}
