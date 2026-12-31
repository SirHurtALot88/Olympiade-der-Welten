/**
 * SPIELERPROFIL, REITER „LEISTUNG“, FRÜHERE SAISON (Chris, 31.12.): Kacheln und Tabelle wie in der laufenden Saison. Der Stand jener Saison
 * wird aus der Saison-Chronik (`saison-chronik.ts`) und den noch unverdichteten Rückblick-Zeilen zusammengesetzt und durch DIESELBE
 * Rechnung geschickt (`baueSaisonLeistung`). Sind die Einzelzeilen weg (Saisons vor dem Archiv), bleiben die Summen aus dem Rückblick.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueSaisonLeistung, type SaisonLeistung, type SaisonLeistungVerletzung } from "@/lib/foundation/spielerprofil-leistung-saison";
import { leseSaisonChronik } from "@/lib/persistence/saison-chronik";

type Db = Parameters<typeof leseSaisonChronik>[0];
type Zeile = Record<string, unknown> & { [k: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export type AltSaison = {
  saisonId: string;
  /** `null`: die Einzel-Einsätze dieser Saison sind nicht gespeichert, es gibt höchstens `summe`. */
  leistung: SaisonLeistung | null;
  verletzungen: SaisonLeistungVerletzung[];
  summe: { einsaetze: number; pp: number } | null;
};

export function baueAltSaison({
  gameState,
  db,
  saveId,
  playerId,
  saisonId,
  betrachterTeamId = null,
  nebel = true,
  nebelBreite = 10,
}: {
  gameState: GameState;
  db: Db;
  saveId: string;
  playerId: string;
  saisonId: string;
  betrachterTeamId?: string | null;
  nebel?: boolean;
  nebelBreite?: 0 | 5 | 10;
}): AltSaison {
  const stand = gameState.seasonState;
  const rueckblick = (stand.seasonSnapshots ?? []).find((s) => s.seasonId === saisonId && s.status !== "dry_run");
  const archiv = (art: string): Zeile[] => leseSaisonChronik(db, saveId, { art, seasonId: saisonId }).saisons.flatMap((s) => s.zeilen);
  // Chronik über Rückblick: verdichtete Rückblick-Zeilen sind dünner.
  const vereint = (art: string, aus: unknown, schluessel: (z: Zeile) => string): Zeile[] => {
    const karte = new Map<string, Zeile>();
    for (const z of [...((aus as Zeile[] | undefined) ?? []), ...archiv(art)]) karte.set(schluessel(z), { ...karte.get(schluessel(z)), ...z });
    return [...karte.values()];
  };
  const auftritte = vereint("auftritte", rueckblick?.playerDisciplinePerformances, (z) => z.id);

  if (auftritte.length === 0) {
    const p = rueckblick?.playerPerformances?.find((z) => z.playerId === playerId);
    const summe = p && (p.appearances ?? 0) > 0 ? { einsaetze: p.appearances ?? 0, pp: Math.round((p.totalPoints ?? 0) * 100) / 100 } : null;
    return { saisonId, leistung: null, verletzungen: [], summe };
  }

  const verletzungen: SaisonLeistungVerletzung[] = archiv("belastung")
    .filter((e) => e.playerId === playerId && (e.unavailableForMatchdays ?? 0) > 0)
    .map((e) => ({ seasonId: saisonId, matchdayId: e.matchdayId, matchdaysMissed: e.unavailableForMatchdays, diagnose: e.diagnose ?? null, schwere: e.schwere ?? null }));
  // Kader am Saisonende: ohne ihn stünde der heutige Verein an den Spieltagen ohne Einsatz.
  const staende = archiv("spieler");
  const form = archiv("form");
  const damals = {
    ...gameState,
    season: { ...gameState.season, id: saisonId, isCompleted: true, currentMatchday: Number.MAX_SAFE_INTEGER },
    rosters: staende.length ? staende.filter((z) => z.teamId).map((z) => ({ playerId: z.playerId, teamId: z.teamId })) : gameState.rosters,
    playerFormState: form.length ? form : gameState.playerFormState,
    seasonState: {
      ...stand,
      seasonId: saisonId,
      matchdayResults: vereint("spieltage", rueckblick?.matchdayResults, (z) => z.id),
      disciplineResults: vereint("ergebnisse", rueckblick?.disciplineResults, (z) => `${z.matchdayResultId}|${z.teamId}|${z.disciplineId}|${z.disciplineSide}`),
      playerDisciplinePerformances: auftritte,
      disciplineSchedule: archiv("disziplinplan"),
      schedule: archiv("spielplan"),
      lineupDrafts: archiv("aufstellungen"),
      formCards: archiv("formkarten"),
    },
  } as unknown as GameState;

  const leistung = baueSaisonLeistung({
    gameState: damals,
    playerId,
    betrachterTeamId,
    nebel,
    nebelBreite,
    // Die Bereichs-Tafel wird für frühere Saisons nicht gezeigt.
    achseVon: () => "pow",
    verletzungen,
  });
  // Eine abgeschlossene Saison hat keine Hochrechnung (Kachel und Zeile „FC Saisonende“).
  leistung.kopf.hochrechnung = null;
  return { saisonId, leistung, verletzungen, summe: { einsaetze: leistung.summe.einsaetze, pp: leistung.summe.pp } };
}
