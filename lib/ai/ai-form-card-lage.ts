import type { GameState } from "@/lib/data/olyDataTypes";
import { getFormCardColorForDisciplineCategory } from "@/lib/lineups/legacy-lineup-modifiers";
import type { LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { computeTeamDisciplineRankTable } from "@/lib/lineups/team-discipline-ranks";
import { getTeamRelationship, buildTeamRivalryLedger } from "@/lib/rivalries/team-rivalries";
import { aufAbGrenzen } from "@/lib/season/auf-abstieg";
import { ligaZuordnungDerSaison } from "@/lib/season/liga-raenge";
import { getSpieltagsGegnerFuerTeam } from "@/lib/season/mini-dm-pod-schedule";
import type { KartenCharakter, KartenLage, KartenLageSpiel } from "@/lib/ai/ai-form-card-key-games";
import { klubHandelVon } from "@/lib/klub/klub-handel-lesen";
import { charakterAusIdentitaet, managerCharakterFuer } from "@/lib/ai/manager-charakter";
import { kiDuellAktivFuer } from "@/lib/resolve/ki-duell";
import { klubNutzenAktivFuer } from "@/lib/resolve/klub-nutzen";

/** Duelle klug spielen (`kiDuell`): Anteil der Seiten, die der Manager bei den Formkarten anders sieht als die Raenge. @stellschraube */
export const KI_DUELL_KARTEN_STREUUNG = 0.3;

/**
 * Liest die Lage fuer die Formkarten-Planung aus dem Spielstand. Nur, was ein Manager auch sieht: Tabelle, Spielplan,
 * Disziplinraenge aller Teams, Kader-Marktwert, Saisonziel, eigene Scoutberichte. Keine gegnerische Aufstellung, keine Karten.
 * `null`, wenn der Spielstand keinen Duell-Spielplan hat (dann plant die KI wie vorher).
 */

type LigaBild = {
  teamIds: string[];
  disziplinRang: Map<string, number>;
  staerkeRang: Record<string, number>;
  marktwertRang: Record<string, number>;
  /** Je Disziplin: ab diesem Wert ist ein Spieler eine Ausnahme (oberes Zehntel der Liga). */
  peakAb: Map<string, number>;
};

const LIGA_MEMO = new WeakMap<object, Map<string, LigaBild>>();

function rangNach(teamIds: string[], wert: (id: string) => number): Record<string, number> {
  return Object.fromEntries([...teamIds].sort((a, b) => wert(b) - wert(a) || a.localeCompare(b)).map((id, i) => [id, i + 1]));
}

function ligaBild(gameState: GameState, liga: string, teamIds: string[], disciplineIds: string[]): LigaBild {
  let jeStand = LIGA_MEMO.get(gameState);
  if (!jeStand) LIGA_MEMO.set(gameState, (jeStand = new Map()));
  const gemerkt = jeStand.get(liga);
  if (gemerkt) return gemerkt;

  const imKader = new Set(teamIds);
  const zuweisungen = gameState.rosters.filter((r) => imKader.has(r.teamId)).map((r) => ({ teamId: r.teamId, playerId: r.playerId }));
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const scores = new Map<string, number>();
  for (const { playerId } of zuweisungen) {
    for (const d of disciplineIds) scores.set(`${playerId}::${d}`, spieler.get(playerId)?.disciplineRatings?.[d] ?? 0);
  }
  const tabelle = computeTeamDisciplineRankTable({ teamIds, disciplineIds, rosterAssignments: zuweisungen, scoreByPlayerAndDiscipline: scores });
  const disziplinRang = new Map<string, number>();
  const rangSumme = new Map<string, number>();
  for (const zeile of tabelle) {
    const rang = zeile.rank ?? teamIds.length;
    disziplinRang.set(`${zeile.teamId}::${zeile.disciplineId}`, rang);
    rangSumme.set(zeile.teamId, (rangSumme.get(zeile.teamId) ?? 0) + rang);
  }
  const marktwert = new Map<string, number>();
  for (const { teamId, playerId } of zuweisungen) marktwert.set(teamId, (marktwert.get(teamId) ?? 0) + (spieler.get(playerId)?.marketValue ?? 0));
  const peakAb = new Map<string, number>();
  for (const d of disciplineIds) {
    const werte = zuweisungen.map((z) => scores.get(`${z.playerId}::${d}`) ?? 0).sort((a, b) => b - a);
    peakAb.set(d, werte[Math.floor(werte.length / 10)] ?? Number.POSITIVE_INFINITY);
  }
  const bild: LigaBild = {
    teamIds,
    disziplinRang,
    staerkeRang: rangNach(teamIds, (id) => -(rangSumme.get(id) ?? teamIds.length * disciplineIds.length)),
    marktwertRang: rangNach(teamIds, (id) => marktwert.get(id) ?? 0),
    peakAb,
  };
  jeStand.set(liga, bild);
  return bild;
}

/** Was die Lage aus dem Aufstellungs-Kontext braucht; das Trainings-Modul (`ki-training-lage.ts`) baut nur diesen Teil. */
export type KartenLageKontext = Pick<LegacyLineupLoadedContext, "gameState" | "seasonDisciplineSchedule" | "matchdayId"> &
  { season: Pick<LegacyLineupLoadedContext["season"], "id" | "currentMatchday"> } &
  Partial<Pick<LegacyLineupLoadedContext, "teamId" | "team" | "matchday">> & { save: { id: string } };

export function baueKartenLage(context: KartenLageKontext): KartenLage | null {
  const gameState = context.gameState;
  const teamId = context.teamId ?? context.team?.id;
  const plan = context.seasonDisciplineSchedule ?? [];
  if (!gameState || !teamId || plan.length === 0 || !gameState.seasonState.schedule?.length) return null;

  const ligen = ligaZuordnungDerSaison(gameState);
  const liga = ligen?.[teamId] ?? "alle";
  const teamIds = gameState.teams.map((t) => t.teamId).filter((id) => (ligen?.[id] ?? "alle") === liga);
  const disciplineIds = [...new Set(plan.flatMap((e) => [e.discipline1?.disciplineId, e.discipline2?.disciplineId]).filter((d): d is string => Boolean(d)))];
  const bild = ligaBild(gameState, liga, teamIds, disciplineIds);

  // Gescoutete Gegner: die eigenen Berichte, mit Regel `klubNutzen` dazu die aus Klubgesprächen dieser Saison.
  const gesichtet = new Set([
    ...(gameState.seasonState.scoutIntelByTeamId?.[teamId] ?? []).map((r) => r.playerId),
    ...(klubNutzenAktivFuer(gameState, context.matchdayId) ? (klubHandelVon(gameState).berichte ?? []) : []).flatMap((s) => {
      const [paar, playerId, seasonId] = s.split(":");
      return paar?.endsWith(`>${teamId}`) && seasonId === gameState.season.id && playerId ? [playerId] : [];
    }),
  ]);
  const ausnahmen = new Set<string>();
  if (gesichtet.size > 0) {
    const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
    for (const r of gameState.rosters) {
      if (!gesichtet.has(r.playerId) || r.teamId === teamId) continue;
      for (const d of disciplineIds) {
        const wert = spieler.get(r.playerId)?.disciplineRatings?.[d] ?? 0;
        if (wert >= (bild.peakAb.get(d) ?? Number.POSITIVE_INFINITY)) ausnahmen.add(`${r.teamId}::${d}`);
      }
    }
  }

  const spiele: KartenLageSpiel[] = [];
  for (const eintrag of [...plan].sort((a, b) => a.matchdayIndex - b.matchdayIndex)) {
    const gegner = getSpieltagsGegnerFuerTeam(gameState, teamId, eintrag.matchdayId, { saveId: context.save.id });
    const seiten = (["d1", "d2"] as const).flatMap((side) => {
      const slot = side === "d1" ? eintrag.discipline1 : eintrag.discipline2;
      if (!slot) return [];
      const gegnerIds = gegner.find((g) => g.disciplineSide === side)?.gegnerTeamIds ?? [];
      const gegnerRaenge = gegnerIds.map((id) => bild.disziplinRang.get(`${id}::${slot.disciplineId}`)).filter((r): r is number => r != null);
      return [
        {
          side,
          disciplineId: slot.disciplineId,
          color: getFormCardColorForDisciplineCategory(slot.category),
          playerCount: slot.playerCount ?? 4,
          eigenRang: bild.disziplinRang.get(`${teamId}::${slot.disciplineId}`) ?? null,
          gegnerRang: gegnerRaenge.length ? Math.min(...gegnerRaenge) : null,
          gegnerRaenge,
          gegnerPeak: gegnerIds.some((id) => ausnahmen.has(`${id}::${slot.disciplineId}`)),
        },
      ];
    });
    spiele.push({ matchdayIndex: eintrag.matchdayIndex, matchdayId: eintrag.matchdayId, gegnerIds: [...new Set(gegner.flatMap((g) => g.gegnerTeamIds))], seiten });
  }
  if (!spiele.some((s) => s.gegnerIds.length > 0)) return null;

  const rivalen = new Set<string>();
  for (const eintrag of buildTeamRivalryLedger(gameState)) {
    if (eintrag.teamAId === teamId) rivalen.add(eintrag.teamBId);
    if (eintrag.teamBId === teamId) rivalen.add(eintrag.teamAId);
  }
  for (const id of teamIds) if ((getTeamRelationship(teamId, id)?.value ?? 0) <= -4) rivalen.add(id);

  const zielRang: Record<string, number | undefined> = {};
  for (const ziel of gameState.seasonState.teamSeasonObjectives ?? []) {
    if (ziel.objectiveId !== "expectation-rank" || ziel.seasonId !== context.season.id) continue;
    const zahl = Number(String(ziel.targetValue ?? "").replace(/\D+/g, ""));
    if (zahl > 0) zielRang[ziel.teamId] = zahl;
  }

  // Ohne Liga-Teilung gibt es keinen Auf- und Abstieg, nur die Spitze.
  const g = liga === "alle" ? null : aufAbGrenzen(teamIds.length, true);
  const grenzen = !g ? [3] : liga === "liga1" ? [3, g.gefahrVon] : [g.aufstiegBis, g.aufstiegChanceBis];

  const duellRegel = kiDuellAktivFuer(gameState, context.matchdayId);

  return {
    seed: `${context.save.id}|${context.season.id}`,
    teamId,
    ligaTeamIds: teamIds,
    spieltag: Math.max(1, context.matchday?.index || context.season?.currentMatchday || 1),
    spieltageGesamt: Math.max(...spiele.map((s) => s.matchdayIndex)),
    punkte: Object.fromEntries(teamIds.map((id) => [id, gameState.seasonState.standings?.[id]?.points ?? 0])),
    staerkeRang: bild.staerkeRang,
    marktwertRang: bild.marktwertRang,
    zielRang,
    grenzen,
    rivalen,
    charakter: duellRegel ? managerCharakterFuer(gameState, teamId) : charakterAusIdentitaet(gameState, teamId),
    spiele,
    ...(duellRegel ? { streuung: KI_DUELL_KARTEN_STREUUNG } : {}),
  };
}
