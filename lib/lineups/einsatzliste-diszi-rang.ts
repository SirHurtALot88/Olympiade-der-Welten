/**
 * RANG DES EIGENEN TEAMS IN EINER DISZIPLIN (Einsatzliste, Kopf, 18.11.). Reine Rechnung, nur Anzeige.
 *
 * Bisher stand dort „RANG 19“ ohne Bezug: es war der KADERSTÄRKE-Rang (Summe der sechs besten
 * Disziplin-Eignungen im Kader, `team-discipline-rank-engine.ts`) über ALLE Teams. Jetzt:
 *  - Vor der ersten Wertung dieser Disziplin: Rang nach Kaderstärke, beschriftet als „Kaderstärke“.
 *  - Sobald die Disziplin in dieser Saison gewertet wurde: echter Disziplin-Saisonrang nach Teampunkten
 *    (`disciplineResults.teamPoints`, nur gewertete Spiele wie die Bilanz), beschriftet als „Saison“.
 *  - Groß der Rang in der eigenen Liga, klein der Rang unter allen Teams.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSharedRankMap } from "@/lib/foundation/season-stand-rank-helpers";
import { buildTeamDisciplineRankRowsFromGameState } from "@/lib/foundation/team-discipline-rank-engine";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";

export type DisziRang = {
  quelle: "kader" | "saison";
  /** Rang in der eigenen Liga; null ohne aktiven Liga-Split. */
  liga: number | null;
  ligaName: string | null;
  ligaGroesse: number | null;
  gesamt: number;
  gesamtVon: number;
  /** Nur Saison: Teampunkte bis zum Vordermann der eigenen Liga (null auf Rang 1 oder ohne Daten). */
  abstandVordermann: number | null;
};

const GEWERTET = new Set(["arena", "pps_duell", "mini_dm_pod"]);

function rangIn(werte: Array<{ teamId: string; value: number }>, teamId: string): number | null {
  return buildSharedRankMap(werte).get(teamId) ?? null;
}

/** Rang nach Kaderstaerke (alle Teams, 1 = bester) in einer Disziplin; leer, wenn die Engine nichts liefert. */
function kaderStaerkeRang(gs: GameState, disciplineId: string): Map<string, number> {
  const aus = new Map<string, number>();
  try {
    for (const z of buildTeamDisciplineRankRowsFromGameState(gs, gs.disciplines, "combined")) {
      const r = z.disciplineRanks[disciplineId];
      if (typeof r === "number" && r > 0) aus.set(z.teamId, r);
    }
  } catch {
    /* ohne Staerke bleibt der Gleichstand geteilt */
  }
  return aus;
}

export function berechneDisziRang(gs: GameState, teamId: string, disciplineId: string): DisziRang | null {
  const teams = gs.teams.map((t) => t.teamId);
  if (!teams.includes(teamId)) return null;
  const split = isLeagueSplitActive(gs);
  const eigene = split ? getLeagueOf(gs, teamId) : null;
  const ligaTeams = split && eigene ? teams.filter((id) => getLeagueOf(gs, id) === eigene) : null;
  const ligaName = eigene === "liga1" ? "Liga 1" : eigene === "liga2" ? "Liga 2" : null;

  // Saisonrang: Teampunkte dieser Disziplin aus gewerteten Spieltagen der laufenden Saison.
  const seasonId = gs.season?.id;
  const gewertete = new Set(
    (gs.seasonState?.matchdayResults ?? [])
      .filter((r) => r.seasonId === seasonId && r.status === "preview_applied")
      .map((r) => r.id),
  );
  const punkte = new Map<string, number>();
  let gefunden = false;
  for (const row of gs.seasonState?.disciplineResults ?? []) {
    if (row.disciplineId !== disciplineId || !gewertete.has(row.matchdayResultId)) continue;
    if (!GEWERTET.has(String(row.resolutionSource)) || typeof row.teamPoints !== "number") continue;
    punkte.set(row.teamId, (punkte.get(row.teamId) ?? 0) + row.teamPoints);
    gefunden = true;
  }
  if (gefunden) {
    const werte = teams.map((id) => ({ teamId: id, value: punkte.get(id) ?? 0 }));
    // Gleichstand nach Teampunkten (frueh in der Saison die Regel, nicht die Ausnahme) wird mit der Kaderstaerke gebrochen:
    // sonst stehen mehrere Teams auf „1.“ und der Gegner-Rang weicht vom Saisonstand ab (Chris 28.11.: Dire Legion „1.“ statt 5.).
    const staerke = kaderStaerkeRang(gs, disciplineId);
    const gebrochen = werte.map((w) => ({ teamId: w.teamId, value: w.value + (staerke.has(w.teamId) ? (teams.length + 1 - staerke.get(w.teamId)!) * 1e-3 : 0) }));
    const gesamt = rangIn(gebrochen, teamId);
    if (gesamt != null) {
      const inLiga = ligaTeams ? gebrochen.filter((w) => ligaTeams.includes(w.teamId)) : null;
      const liga = inLiga ? rangIn(inLiga, teamId) : null;
      const feld = ligaTeams ? werte.filter((w) => ligaTeams.includes(w.teamId)) : werte;
      const eigenPunkte = punkte.get(teamId) ?? 0;
      const ueber = feld.map((w) => w.value).filter((v) => v > eigenPunkte + 0.0001);
      return {
        quelle: "saison",
        liga,
        ligaName,
        ligaGroesse: ligaTeams?.length ?? null,
        gesamt,
        gesamtVon: teams.length,
        abstandVordermann: ueber.length > 0 ? Math.round((Math.min(...ueber) - eigenPunkte) * 10) / 10 : null,
      };
    }
  }

  // Kaderstärke: beide Räume aus derselben Engine (Liga-Raum und alle Teams).
  try {
    const kombi = buildTeamDisciplineRankRowsFromGameState(gs, gs.disciplines, "combined").find((z) => z.teamId === teamId);
    const gesamt = kombi?.disciplineRanks[disciplineId];
    if (!gesamt) return null;
    const liga = split
      ? (buildTeamDisciplineRankRowsFromGameState(gs, gs.disciplines, "scoped").find((z) => z.teamId === teamId)?.disciplineRanks[disciplineId] ?? null)
      : null;
    return { quelle: "kader", liga: liga || null, ligaName, ligaGroesse: ligaTeams?.length ?? null, gesamt, gesamtVon: teams.length, abstandVordermann: null };
  } catch {
    return null;
  }
}

export type GegnerRangZeile = {
  teamId: string;
  name: string;
  kuerzel: string;
  /** Rang in der Liga DES GEGNERS (Rang 1 = bester); null ohne Liga-Split. */
  liga: number | null;
  ligaName: string | null;
  gesamt: number | null;
  gesamtVon: number | null;
  quelle: "kader" | "saison" | null;
};

/**
 * RANG DER GEGNER IN EINER DISZIPLIN (Einsatzliste, Kopf, 21.11.): je Gegner der Rang in seiner Liga
 * (klein dahinter der Rang unter allen), mit derselben Quelle wie der eigene Rang
 * (Saisonwertung, sonst Kaderstärke). Bei Duell ein Eintrag, bei der Vierergruppe alle drei.
 * Rang 1 ist immer der beste. Reine Anzeige.
 */
export function berechneGegnerRaenge(gs: GameState, gegnerTeamIds: readonly string[], disciplineId: string): GegnerRangZeile[] {
  const teams = new Map(gs.teams.map((t) => [t.teamId, t] as const));
  return gegnerTeamIds.map((teamId) => {
    const rang = berechneDisziRang(gs, teamId, disciplineId);
    return {
      teamId,
      name: teams.get(teamId)?.name ?? teamId,
      kuerzel: teams.get(teamId)?.shortCode ?? teamId.slice(0, 3).toUpperCase(),
      liga: rang?.liga ?? null,
      ligaName: rang?.ligaName ?? null,
      gesamt: rang?.gesamt ?? null,
      gesamtVon: rang?.gesamtVon ?? null,
      quelle: rang?.quelle ?? null,
    };
  });
}

export type FeldZeile = GegnerRangZeile & { eigen: boolean };

/** Vierergruppe (25.12.): eigenes Team und die drei Gegner in einer Reihe, bester Rang zuerst, ohne Rang hinten. */
export function ordneVierergruppe(eigen: GegnerRangZeile, gegner: readonly GegnerRangZeile[]): FeldZeile[] {
  return [{ ...eigen, eigen: true }, ...gegner.map((g) => ({ ...g, eigen: false }))].sort(
    (a, b) => (a.gesamt ?? Infinity) - (b.gesamt ?? Infinity) || a.name.localeCompare(b.name, "de"),
  );
}

/**
 * GROSSES FELD (Staffel: ein Rennen mit allen Teams der Liga, 16 oder 20): im Kopf stehen nur drei Zeilen, damit die
 * Kachel so hoch bleibt wie bei vier Teams. Die Spitze, das Team direkt vor uns und wir; stehen wir selbst unter den
 * ersten drei, sind es die ersten drei. Die ganze Liste zeigt der Hover. Bis vier Teams bleibt alles stehen.
 */
export function feldAusschnitt<T extends { eigen: boolean }>(feld: readonly T[]): T[] {
  if (feld.length <= 4) return [...feld];
  const wir = feld.findIndex((z) => z.eigen);
  return wir < 3 ? feld.slice(0, 3) : [feld[0]!, feld[wir - 1]!, feld[wir]!];
}
