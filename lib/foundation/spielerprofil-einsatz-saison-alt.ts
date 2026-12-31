/**
 * SPIELERPROFIL, REITER „LEISTUNG“, FRÜHERE SAISON (Chris, 31.12.): jeder Einsatz einer abgeschlossenen Saison mit Spieltag, Disziplin,
 * Gegner, Platz und PP. Die Zeilen kommen aus der Saison-Chronik (`saison-chronik.ts`), dazu die noch unverdichteten Zeilen des
 * Rückblicks. PP und Platz rechnet DIESELBE Punktetabelle wie die laufende Saison. Nur öffentliche Werte (kein Nebel nötig).
 * Sind die Einzelzeilen weg (Saisons vor dem Archiv), bleiben die Summen aus dem Rückblick und `ohneDaten`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { medailleFuerPlatz } from "@/lib/foundation/spielerprofil-leistung-modell";
import { spieltagNummer } from "@/lib/foundation/spielerprofil-modell";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { leseSaisonChronik } from "@/lib/persistence/saison-chronik";

type Db = Parameters<typeof leseSaisonChronik>[0];
type Zeile = Record<string, any>;

export type AltEinsatz = {
  schluessel: string;
  spieltag: number;
  disziplinId: string;
  teamId: string;
  gegner: Array<{ teamId: string; name: string }>;
  platz: number | null;
  feld: number;
  medaille: "gold" | "silber" | "bronze" | null;
  pp: number;
  ergebnis: "S" | "U" | "N" | null;
};

export type AltSaison = {
  saisonId: string;
  /** `false`: die Einzel-Einsätze dieser Saison sind nicht gespeichert, es gibt höchstens `summe`. */
  einzeln: boolean;
  zeilen: AltEinsatz[];
  summe: { einsaetze: number; pp: number } | null;
};

const r2 = (x: number) => Math.round(x * 100) / 100;

export function baueAltSaison({ gameState, db, saveId, playerId, saisonId }: { gameState: GameState; db: Db; saveId: string; playerId: string; saisonId: string }): AltSaison {
  const stand = gameState.seasonState;
  const rueckblick = (stand.seasonSnapshots ?? []).find((s) => s.seasonId === saisonId && s.status !== "dry_run");
  const archiv = (art: string): Zeile[] => leseSaisonChronik(db, saveId, { art, seasonId: saisonId }).saisons.flatMap((s) => s.zeilen);
  // Chronik zuerst (vollständige Zeilen), der Rückblick füllt nur, was dort fehlt (verdichtete Zeilen sind dünner).
  const vereint = (art: string, aus: unknown, schluessel: (z: Zeile) => string): Zeile[] => {
    const karte = new Map<string, Zeile>();
    for (const z of [...((aus as Zeile[] | undefined) ?? []), ...archiv(art)]) karte.set(schluessel(z), { ...karte.get(schluessel(z)), ...z });
    return [...karte.values()];
  };
  const auftritte = vereint("auftritte", rueckblick?.playerDisciplinePerformances, (z) => z.id);

  const eigeneSumme = () => {
    const p = rueckblick?.playerPerformances?.find((z) => z.playerId === playerId);
    return p && (p.appearances ?? 0) > 0 ? { einsaetze: p.appearances ?? 0, pp: r2(p.totalPoints ?? 0) } : null;
  };
  if (auftritte.length === 0) return { saisonId, einzeln: false, zeilen: [], summe: eigeneSumme() };

  const ergebnisse = vereint("ergebnisse", rueckblick?.disciplineResults, (z) => `${z.matchdayResultId}|${z.teamId}|${z.disciplineId}|${z.disciplineSide}`);
  const spieltage = vereint("spieltage", rueckblick?.matchdayResults, (z) => z.id);
  const disziplinplan = vereint("disziplinplan", [], (z) => z.matchdayId);
  const spielplan = vereint("spielplan", [], (z) => z.id);
  const damals = {
    ...gameState,
    season: { ...gameState.season, id: saisonId },
    seasonState: { ...stand, seasonId: saisonId, matchdayResults: spieltage, disciplineResults: ergebnisse, playerDisciplinePerformances: auftritte, disciplineSchedule: disziplinplan },
  } as unknown as GameState;

  const eintraege = buildSeasonPointsLedger(damals, saisonId).pointEntries.filter((e) => Number.isFinite(e.points) && e.matchdayId);
  const feld = new Map<string, number>();
  for (const e of eintraege) feld.set(`${e.matchdayId}|${e.disciplineId}`, (feld.get(`${e.matchdayId}|${e.disciplineId}`) ?? 0) + 1);
  const name = new Map(gameState.teams.map((t) => [t.teamId, t.name] as const));
  const ergebnisVon = new Map(ergebnisse.map((z) => [`${z.matchdayResultId}|${z.disciplineId}|${z.teamId}`, z] as const));

  const zeilen = eintraege
    .filter((e) => e.playerId === playerId)
    .map((e): AltEinsatz => {
      const z = ergebnisVon.get(`${e.matchdayResultId}|${e.disciplineId}|${e.teamId}`);
      const gegnerIds: string[] = z?.miniDmPod?.teamIds?.filter((id: string) => id !== e.teamId) ?? (z?.opponentTeamId ? [z.opponentTeamId] : []);
      const ausPlan = () =>
        spielplan
          .filter((f) => f.matchdayId === e.matchdayId && (f.homeTeamId === e.teamId || f.awayTeamId === e.teamId))
          .map((f) => (f.homeTeamId === e.teamId ? f.awayTeamId : f.homeTeamId) as string);
      const punkte = typeof z?.teamPoints === "number" && z.resolutionSource && z.resolutionSource !== "pps" ? (z.teamPoints as number) : null;
      const platz = e.rankInDiscipline > 0 ? e.rankInDiscipline : null;
      return {
        schluessel: e.performanceId,
        spieltag: spieltagNummer(e.matchdayId!) ?? 0,
        disziplinId: e.disciplineId,
        teamId: e.teamId,
        gegner: (gegnerIds.length ? gegnerIds : ausPlan()).map((id) => ({ teamId: id, name: name.get(id) ?? id })),
        platz,
        feld: feld.get(`${e.matchdayId}|${e.disciplineId}`) ?? 0,
        medaille: platz == null ? null : medailleFuerPlatz(platz),
        pp: r2(e.points),
        ergebnis: punkte == null ? null : punkte >= 2 ? "S" : punkte >= 1 ? "U" : "N",
      };
    })
    .sort((a, b) => a.spieltag - b.spieltag || a.disziplinId.localeCompare(b.disziplinId));

  // Summe aus den ungerundeten PP: sonst weicht sie um Cent von der Saisonzeile im Rückblick ab.
  const pp = eintraege.filter((e) => e.playerId === playerId).reduce((s, e) => s + e.points, 0);
  return { saisonId, einzeln: true, zeilen, summe: zeilen.length ? { einsaetze: zeilen.length, pp: r2(pp) } : null };
}
