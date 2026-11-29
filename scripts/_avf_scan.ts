import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getMatchdayLeagueLineupReadiness } from "@/lib/foundation/matchday-arena-readiness";
const p = createPersistenceService();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const l = (p as any).listSaves() as Array<{ saveId: string; name: string; updatedAt: string }>;
for (const s of l.slice(0, 12)) {
  const save = p.getSaveById(s.saveId);
  if (!save) continue;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const g = save.gameState as any;
  const md = g.season?.currentMatchday;
  const mdId = g.matchdayState?.matchdayId;
  const r = g.seasonState?.disciplineSchedule?.find((x: { matchdayId: string }) => x.matchdayId === mdId);
  let ready = "?";
  try {
    const rr = getMatchdayLeagueLineupReadiness(g);
    ready = `${rr.readyCount}/${rr.totalCount}`;
  } catch (e) {
    ready = String(e).slice(0, 40);
  }
  const mensch = (g.teams ?? []).filter((t: { controlledBy?: string; ownerId?: string }) => t.ownerId && !String(t.ownerId).startsWith("ai")).map((t: { teamId: string; ownerId: string }) => `${t.teamId}:${t.ownerId}`).slice(0, 4);
  console.log(JSON.stringify({ id: s.saveId, upd: s.updatedAt, season: g.season?.id, md, mdId, d: [r?.discipline1?.disciplineId, r?.discipline2?.disciplineId], ready, mensch }));
}
