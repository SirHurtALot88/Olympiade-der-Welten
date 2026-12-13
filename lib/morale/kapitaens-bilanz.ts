/**
 * KAPITAENS-BILANZ NACH DEM SPIELTAG (07.12., docs/design/kapitaen-bau-07-12.md).
 *
 * Nach dem Buchen einer Spieltagsseite:
 *  1. jedes Team traegt einen Kapitaens-Datensatz mit frischem Profil-Schnappschuss (`aktualisiereKapitaensDatensaetze`): ein nicht ernannter
 *     Vorschlag ist damit ernannt (Postfach meldet es), Training der Saison zaehlt ab dem naechsten Spieltag;
 *  2. fuer Teams von Menschen wird abgelegt, was die Binde auf dieser Seite gebucht hat (`seasonState.kapitaensBilanz`, nur Anzeige der
 *     Kachel). Gerechnet auf dem Stand VOR dem Buchen, also dem Stand, mit dem die Arena lief.
 * Mit Regel "alt" bleibt der Spielstand dieselbe Referenz.
 */
import type { GameState, KapitaensBilanzEintrag, LineupDisciplineSide } from "@/lib/data/olyDataTypes";
import { aktualisiereKapitaensDatensaetze } from "@/lib/morale/kapitaens-binde";
import { kapitaensFormSeite } from "@/lib/morale/kapitaens-form";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";

export function kapitaensBilanzEintraege(vorher: GameState, matchdayId: string, seiten: readonly LineupDisciplineSide[]): KapitaensBilanzEintrag[] {
  if (!kapitaensProfilAktiv(vorher)) return [];
  let plan: ReturnType<typeof getSeasonDisciplineScheduleEntry> = null;
  try {
    plan = getSeasonDisciplineScheduleEntry(vorher, matchdayId);
  } catch {
    plan = null;
  }
  if (!plan) return [];
  const menschen = Object.entries(vorher.seasonState.teamControlSettings ?? {})
    .filter(([, s]) => s?.controlMode === "manual")
    .map(([id]) => id);
  const eintraege: KapitaensBilanzEintrag[] = [];
  for (const teamId of menschen) {
    for (const side of seiten) {
      const slot = side === "d1" ? plan.discipline1 : plan.discipline2;
      if (!slot?.disciplineId) continue;
      const seite = kapitaensFormSeite(vorher, teamId, matchdayId, slot.disciplineId, side);
      if (!seite) continue;
      eintraege.push({
        seasonId: vorher.season.id,
        matchdayId,
        teamId,
        side,
        disciplineId: slot.disciplineId,
        traegerId: seite.binde.traeger.id,
        traegerName: seite.binde.traeger.name,
        vertretung: seite.binde.vertretung,
        halb: seite.binde.halb,
        gegnerTeamIds: seite.gegnerTeamIds,
        rivale: seite.rivale,
        kapitaenAufgestellt: seite.kapitaenAufgestellt,
        karte: seite.karteHier && seite.karte ? { farbe: seite.karte.farbe, wert: seite.karte.wert } : null,
        form: [...seite.jeSpieler.entries()].map(([playerId, e]) => ({ playerId, plan: e.plan, nerven: e.nerven, summe: e.summe })),
        stufen: { ...seite.binde.profil.stufen },
      });
    }
  }
  return eintraege;
}

/** Nach dem Buchen: Datensaetze nachfuehren und die Bilanz ablegen. Rein; ohne Regel "profil" dieselbe Referenz. */
export function bucheKapitaensSpieltag(vorher: GameState, nachher: GameState, matchdayId: string, seiten: readonly LineupDisciplineSide[]): GameState {
  if (!kapitaensProfilAktiv(nachher)) return nachher;
  const neu = kapitaensBilanzEintraege(vorher, matchdayId, seiten);
  let stand = nachher;
  if (neu.length > 0) {
    const schluessel = new Set(neu.map((e) => `${e.seasonId}|${e.matchdayId}|${e.teamId}|${e.side}`));
    const alt = (nachher.seasonState.kapitaensBilanz ?? []).filter((e) => !schluessel.has(`${e.seasonId}|${e.matchdayId}|${e.teamId}|${e.side}`));
    stand = { ...nachher, seasonState: { ...nachher.seasonState, kapitaensBilanz: [...alt, ...neu] } };
  }
  return aktualisiereKapitaensDatensaetze(stand);
}

/** Bilanz eines Teams in dieser Saison, nach Spieltag sortiert. */
export function kapitaensBilanzDesTeams(gameState: Pick<GameState, "seasonState" | "season">, teamId: string): KapitaensBilanzEintrag[] {
  const ids = gameState.season.matchdayIds ?? [];
  return (gameState.seasonState.kapitaensBilanz ?? [])
    .filter((e) => e.seasonId === gameState.season.id && e.teamId === teamId)
    .sort((a, b) => ids.indexOf(a.matchdayId) - ids.indexOf(b.matchdayId) || a.side.localeCompare(b.side));
}
