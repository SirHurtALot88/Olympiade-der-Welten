/**
 * KI HOLT VERTRAGSLOSE SOFORT (22.12., Stempel `vereinslosSofort`, Doku `docs/regeln/vereinslos-sofort.md`). Läuft vor jedem Spieltag mit geschlossenem Fenster,
 * nur für KI-Teams, nur über den normalen Kaufweg (Verhandlung, Forderung, Vorstand, Kasse, Kaderplatz, Verkaufssperre gelten wie beim Menschen).
 *
 * MASSVOLL, damit der Markt nicht leergekauft wird:
 *   1. NOT: hat ein Team weniger gesunde Spieler als der Spieltag Plätze hat, holt es höchstens `NOT_JE_TEAM` billige Vertragslose, ligaweit höchstens `NOT_JE_SPIELTAG`.
 *   2. VERSTÄRKUNG: nur an jedem dritten Spieltag (fester Würfel aus Saison und Spieltag), ligaweit EIN Spieler, nur wenn er stärker ist als der sechstbeste des
 *      Teams und die Kasse Ablöse, Handgeld und das ganze Jahresgehalt trägt. Erst ab Spieltag 2: am Spieltag davor hat der Mensch die Freien schon gesehen.
 */
import { getTransferControlSettings as getTeamControlSettings } from "@/lib/ai/ki-delegierte-transfers";
import { NOTKADER_RATEN, NOTKADER_SPIELTAGE, NOTKADER_MAX_VERSUCHE_JE_PLATZ, vereinsloseNachGehalt } from "@/lib/ai/ai-notkader-service";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { istEinsetzbar } from "@/lib/fatigue/fatigue-injury-service";
import { executeLocalTransfermarktBuy, previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { laufenderSpieltag, vereinslosSofortFensterLage } from "@/lib/market/vereinslos-sofort-lage";
import { klubWissenFuer } from "@/lib/scouting/klub-wissen";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";

export const AI_VEREINSLOS_SOFORT_TRANSFER_SOURCE = "ai_vereinslos_sofort";
export const NOT_JE_TEAM = 2;
export const NOT_JE_SPIELTAG = 8;
/** Verstärkung nur, wenn der Würfel des Spieltags durch diese Zahl teilbar ist. */
export const VERSTAERKUNG_JEDER_NTE = 3;

export type AiVereinslosSofortKauf = { teamId: string; playerId: string; grund: "verletzungsnot" | "verstaerkung" };

/** Fester Würfel (FNV-1a), damit derselbe Spielstand immer dasselbe tut. */
export function spieltagsWuerfel(seasonId: string, matchdayId: string): number {
  let hash = 2166136261;
  for (const zeichen of `${seasonId}|${matchdayId}|vereinslos-sofort`) {
    hash ^= zeichen.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Plätze, die der Spieltag braucht (beide Disziplinen). */
function plaetzeAmSpieltag(state: GameState, matchdayId: string): number {
  const eintrag = getSeasonDisciplineScheduleEntry(state, matchdayId);
  return (eintrag?.discipline1?.playerCount ?? 0) + (eintrag?.discipline2?.playerCount ?? 0);
}

function gesunde(state: GameState, teamId: string, matchdayId: string): number {
  return state.rosters.filter((entry) => entry.teamId === teamId && istEinsetzbar(state, entry.playerId, teamId, matchdayId)).length;
}

/** Stärke des sechstbesten Spielers (die besten sechs tragen den Kader). */
function sechstbesteStaerke(state: GameState, teamId: string, spielerById: Map<string, Player>, staerke: (p: Player) => number): number {
  const werte = state.rosters
    .filter((entry) => entry.teamId === teamId)
    .map((entry) => {
      const spieler = spielerById.get(entry.playerId);
      return spieler ? staerke(spieler) : 0;
    })
    .sort((links, rechts) => rechts - links);
  return werte[5] ?? 0;
}

/** Kauft den ersten passenden Kandidaten, den der Kaufweg annimmt; `reicht` prüft zusätzlich die Kasse mit den Zahlen der Vorschau. */
function kaufeErsten(input: {
  saveId: string;
  seasonId: string;
  teamId: string;
  kandidaten: string[];
  reicht: (vorschau: ReturnType<typeof previewLocalTransfermarktBuy>) => boolean;
}): string | null {
  for (const playerId of input.kandidaten.slice(0, NOTKADER_MAX_VERSUCHE_JE_PLATZ)) {
    const params = { saveId: input.saveId, seasonId: input.seasonId, teamId: input.teamId, playerId, transferSource: AI_VEREINSLOS_SOFORT_TRANSFER_SOURCE };
    const vorschau = previewLocalTransfermarktBuy(params);
    if (!vorschau.canBuy || !input.reicht(vorschau)) continue;
    const ergebnis = executeLocalTransfermarktBuy(params);
    if (ergebnis.canBuy && ergebnis.transferCreated) return playerId;
  }
  return null;
}

export function fuehreKiVereinslosSofortAus(input: { saveId: string; persistence?: PersistenceService }): AiVereinslosSofortKauf[] {
  const lese = () => (input.persistence ?? createPersistenceService()).getSaveById(input.saveId)?.gameState;
  const start = lese();
  const lage = start ? vereinslosSofortFensterLage(start) : null;
  if (!start || !lage?.moeglich) return [];
  const seasonId = start.season.id;
  const matchdayId = start.matchdayState.matchdayId;
  const plaetze = plaetzeAmSpieltag(start, matchdayId);
  const kiTeams = start.teams.filter((team) => getTeamControlSettings(start, team.teamId)?.controlMode === "ai");
  const kaeufe: AiVereinslosSofortKauf[] = [];

  // 1. Verletzungsnot: die am schlimmsten betroffenen Teams zuerst.
  const not = kiTeams
    .map((team) => ({ teamId: team.teamId, fehlt: plaetze - gesunde(start, team.teamId, matchdayId) }))
    .filter((eintrag) => plaetze > 0 && eintrag.fehlt > 0)
    .sort((links, rechts) => rechts.fehlt - links.fehlt || links.teamId.localeCompare(rechts.teamId));
  for (const { teamId, fehlt } of not) {
    for (let i = 0; i < Math.min(fehlt, NOT_JE_TEAM) && kaeufe.length < NOT_JE_SPIELTAG; i += 1) {
      const state = lese();
      const cash = state?.teams.find((team) => team.teamId === teamId)?.cash ?? 0;
      if (!state) break;
      const playerId = kaufeErsten({
        saveId: input.saveId,
        seasonId,
        teamId,
        kandidaten: vereinsloseNachGehalt(state, new Set(), teamId).map((entry) => entry.player.id),
        reicht: (v) => (v.purchasePrice ?? 0) + (v.handgeld?.betrag ?? 0) + ((v.salary ?? 0) * NOTKADER_RATEN) / NOTKADER_SPIELTAGE <= cash,
      });
      if (!playerId) break;
      kaeufe.push({ teamId, playerId, grund: "verletzungsnot" });
    }
  }

  // 2. Verstärkung: selten, ligaweit höchstens einer. Teams mit der größten Kasse zuerst, jedes Team nur mit einem echten Sprung.
  if (laufenderSpieltag(start).nummer < 2 || spieltagsWuerfel(seasonId, matchdayId) % VERSTAERKUNG_JEDER_NTE !== 0) return kaeufe;
  const state = lese();
  if (!state) return kaeufe;
  const spielerById = new Map(state.players.map((p) => [p.id, p] as const));
  const freie = vereinsloseNachGehalt(state, new Set());
  const nachKasse = state.teams
    .filter((team) => kiTeams.some((ki) => ki.teamId === team.teamId) && !kaeufe.some((k) => k.teamId === team.teamId))
    .sort((links, rechts) => (rechts.cash ?? 0) - (links.cash ?? 0));
  for (const team of nachKasse) {
    // KI_KLUB_WISSEN: „stärker“ nach dem, was das Team sieht (eigene Spieler echt); ohne die Regel wie bisher nach `rating`.
    const wissen = klubWissenFuer(state, team.teamId);
    const staerke = (p: Player) => (wissen ? wissen.staerke(p) : (p.rating ?? 0));
    const schwelle = sechstbesteStaerke(state, team.teamId, spielerById, staerke);
    const kandidaten = freie
      .map((entry) => ({ id: entry.player.id, wert: staerke(entry.player) }))
      .filter((entry) => entry.wert > schwelle)
      .sort((links, rechts) => rechts.wert - links.wert)
      .map((entry) => entry.id);
    if (kandidaten.length === 0) continue;
    const cash = team.cash ?? 0;
    const playerId = kaufeErsten({
      saveId: input.saveId,
      seasonId,
      teamId: team.teamId,
      kandidaten,
      reicht: (v) => (v.purchasePrice ?? 0) + (v.handgeld?.betrag ?? 0) + (v.salary ?? 0) <= cash,
    });
    if (playerId) {
      kaeufe.push({ teamId: team.teamId, playerId, grund: "verstaerkung" });
      break;
    }
  }
  return kaeufe;
}
