// Sichtprüfung Spieltagswertung (13.12.): zieht aus einer SPIELSTAND-KOPIE (OLY_APP_SQLITE_PATH, nie der echte Stand) die GEBUCHTEN
// Ergebnisse eines Spieltags (disciplineResults) und baut daraus die Eingabe der Komponente (Harness: scripts/spieltagswertung-harness.tsx).
//   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/spieltagswertung-daten-extrahieren.ts <saveId> <teamId> <matchdayId> <ausgabe.json>
import { writeFileSync } from "node:fs";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const [saveId, teamId, matchdayId, aus] = process.argv.slice(2);
if (!saveId || !teamId || !matchdayId || !aus) throw new Error("Nutzung: tsx spieltagswertung-daten-extrahieren.ts <saveId> <teamId> <matchdayId> <aus.json>");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const gs: any = createPersistenceService().getSaveById(saveId)!.gameState;
const ss = gs.seasonState;
const rows = (ss.disciplineResults as any[]).filter((r) => r.matchdayResultId.endsWith(`__${matchdayId}`));
const fixtures = (ss.schedule as any[]).filter((f) => f.matchdayId === matchdayId);
const liga: Record<string, string> = {};
for (const f of fixtures) { liga[f.homeTeamId] = f.leagueTier; liga[f.awayTeamId] = f.leagueTier; }
const d1Id = rows.find((r) => r.disciplineSide === "d1")!.disciplineId as string;
const d2Id = rows.find((r) => r.disciplineSide === "d2")!.disciplineId as string;
const name = (id: string) => (id === "tdm" ? "TDM" : id === "climbing" ? "Climbing" : id);
const teamIds = [...new Set(rows.map((r) => r.teamId as string))];
const teamResults = teamIds.map((id) => {
  const seite = (s: "d1" | "d2") => {
    const r = rows.find((x) => x.teamId === id && x.disciplineSide === s);
    if (!r) return { punkte: null, ergebnis: null };
    return {
      punkte: r.teamPoints as number,
      ergebnis: r.duellSeiten
        ? { art: "duell", eigen: r.duellSeiten[0], gegner: r.duellSeiten[1], gegnerTeamId: r.opponentTeamId ?? null,
            skala: r.ergebnisSkala === "e1" ? r.ergebnisNormiert : null, verhaeltnis: r.verhaeltnis ?? null, wertungsModus: r.wertungsModus ?? null }
        : null,
    };
  };
  const a = seite("d1"), b = seite("d2");
  return { teamId: id, d1DisciplineId: d1Id, d1Points: a.punkte, d2DisciplineId: d2Id, d2Points: b.punkte, totalPoints: (a.punkte ?? 0) + (b.punkte ?? 0), d1Ergebnis: a.ergebnis, d2Ergebnis: b.ergebnis };
});
const standings = teamIds.map((id) => {
  const st = ss.standings[id];
  const delta = teamResults.find((t) => t.teamId === id)!.totalPoints;
  return { teamId: id, currentRank: st.rank, projectedRank: st.rank, currentPoints: (st.points ?? 0) - delta, projectedPoints: st.points ?? 0, pointsDelta: delta };
});
const teamMeta = teamIds.map((id) => {
  const t = gs.teams.find((x: any) => x.teamId === id);
  return [id, { code: t.shortCode, name: t.name, logoUrl: getTeamLogoBrowserUrl(id, t.logoPath ?? null) }];
});
writeFileSync(aus, JSON.stringify({ ownTeamId: teamId, d1: { disciplineId: d1Id, displayName: name(d1Id) }, d2: { disciplineId: d2Id, displayName: name(d2Id) }, teamResults, standings, teamMeta, liga }, null, 1));
console.log("geschrieben", aus, teamIds.length, "Teams");
process.exit(0);
