/**
 * LAGE DES EIGENEN TEAMS in der ersten Kopfzeile (Chris 02.01.): Tabellenplatz mit Pfeil, Form der letzten fünf Spieltage,
 * nächster Gegner mit Platz und Verletzte. Reine Anzeige aus vorhandenen Rechenstellen:
 * Platz und Pfeil wie im Saisonstand (`buildStandingsMatchdayRankPair`), Form aus den gebuchten Disziplin-Ergebnissen
 * (Töne wie im Saisonstand, `formTon`), Gegner aus der Spieltagsübersicht, Verletzte aus `verletzteIdsVon`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildStandingsMatchdayRankPair } from "@/lib/foundation/season-standings-matchday-rank-delta";
import { buildSpieltagsUebersicht } from "@/lib/foundation/season-matchday-fixtures-overview";
import { verletzteIdsVon } from "@/lib/foundation/team-seite-modell";
import { isSeasonEndPhase } from "@/lib/season/season-transition-phases";
import { formTon, type FormTon } from "@/lib/season/saisonstand-modern-logik";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import { formatLeagueTierLabel } from "@/lib/season/league-history";
import { addierePunkte } from "@/lib/standings/punkte-format";

export const KOPF_FORM_ANZAHL = 5;
/** „Stammspieler“ = einer der so vielen stärksten des Kaders nach OVR. */
export const KOPF_STAMM_ANZAHL = 6;

export type KopfFormTag = { spieltag: number; punkte: number; ton: FormTon };

export type KopfLage = {
  platz: number | null;
  /** Plätze gewonnen (+) oder verloren (−) an der letzten Wertung. */
  wechsel: number | null;
  ligaName: string | null;
  punkte: number | null;
  /** Gewertete Spieltage der Saison, ältester zuerst, höchstens fünf. */
  form: KopfFormTag[];
  gegner: { teamId: string; spieltag: number; heim: boolean; platz: number | null } | null;
  verletzte: Array<{ id: string; name: string; stamm: boolean }>;
};

const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export function baueKopfLage(input: {
  gameState: GameState;
  teamId: string;
  saveId?: string | null;
  ovrVon: (playerId: string) => number | null | undefined;
}): KopfLage {
  const { gameState, teamId, saveId = null, ovrVon } = input;
  const seasonState = gameState.seasonState;
  const seasonId = gameState.season.id;
  const matchdayIds = gameState.season.matchdayIds ?? [];

  // Gewertete Spieltage und die Punkte des Teams je Spieltag.
  const gebucht = new Map(
    (seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === seasonId && r.status === "preview_applied")
      .map((r) => [r.id, r.matchdayId] as const),
  );
  const tagespunkte = new Map<string, number>();
  for (const zeile of seasonState.disciplineResults ?? []) {
    if (zeile.teamId !== teamId || !endlich(zeile.teamPoints)) continue;
    const matchdayId = gebucht.get(zeile.matchdayResultId);
    if (matchdayId) tagespunkte.set(matchdayId, addierePunkte(tagespunkte.get(matchdayId) ?? 0, zeile.teamPoints));
  }
  const form = matchdayIds
    .map((id, index) => ({ id, spieltag: index + 1 }))
    .filter((t) => tagespunkte.has(t.id))
    .slice(-KOPF_FORM_ANZAHL)
    .map((t) => ({ spieltag: t.spieltag, punkte: tagespunkte.get(t.id)!, ton: formTon(tagespunkte.get(t.id)!) }));
  const hatWertung = gebucht.size > 0;

  // Platz in der eigenen Liga samt Bewegung; vor dem ersten gewerteten Spieltag gibt es noch keinen.
  const split = isLeagueSplitActive(gameState);
  const liga = split ? getLeagueOf(gameState, teamId) : null;
  const ligaTeams = gameState.teams
    .filter((t) => !split || getLeagueOf(gameState, t.teamId) === liga)
    .map((t) => ({ teamId: t.teamId, teamName: t.name, league: split ? liga : null }));
  const paar = hatWertung ? buildStandingsMatchdayRankPair(ligaTeams, seasonState.standings, gameState).get(teamId) ?? null : null;
  const rangVon = (id: string) => {
    const rang = seasonState.standings?.[id]?.rank;
    return hatWertung && endlich(rang) ? rang : null;
  };

  // Nächster Gegner: der erste noch nicht gewertete Spieltag, an dem das Team eine Paarung hat.
  let gegner: KopfLage["gegner"] = null;
  if (!isSeasonEndPhase(gameState.gamePhase)) {
    const gewerteteTage = new Set(gebucht.values());
    const index = matchdayIds.findIndex((id) => !gewerteteTage.has(id));
    if (index >= 0) {
      const uebersicht = buildSpieltagsUebersicht(gameState, matchdayIds[index]!, { saveId });
      const paarung = uebersicht?.paarungen.find((p) => p.homeTeamId === teamId || p.awayTeamId === teamId) ?? null;
      if (paarung) {
        const heim = paarung.homeTeamId === teamId;
        const gegnerId = heim ? paarung.awayTeamId : paarung.homeTeamId;
        gegner = { teamId: gegnerId, spieltag: index + 1, heim, platz: rangVon(gegnerId) };
      }
    }
  }

  // Verletzte des eigenen Kaders; Stammspieler zuerst.
  const verletztIds = verletzteIdsVon(gameState);
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId);
  const stamm = new Set(
    [...kader].sort((a, b) => (ovrVon(b) ?? 0) - (ovrVon(a) ?? 0)).slice(0, KOPF_STAMM_ANZAHL),
  );
  const namen = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  const verletzte = kader
    .filter((id) => verletztIds.has(id))
    .map((id) => ({ id, name: namen.get(id) ?? id, stamm: stamm.has(id) }))
    .sort((a, b) => Number(b.stamm) - Number(a.stamm) || a.name.localeCompare(b.name, "de"));

  const punkte = seasonState.standings?.[teamId]?.points;
  return {
    platz: rangVon(teamId),
    wechsel: paar?.delta ?? null,
    ligaName: liga ? formatLeagueTierLabel(liga) : null,
    punkte: hatWertung && endlich(punkte) ? punkte : null,
    form,
    gegner,
    verletzte,
  };
}
