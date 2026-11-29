import { createPersistenceService } from "@/lib/persistence/persistence-service";
const p = createPersistenceService();
const save = p.getSaveById(process.argv[2]!);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = save!.gameState as any;
const mdId = g.matchdayState?.matchdayId;
const drafts = g.seasonState?.lineupDrafts;
console.log(typeof drafts, Array.isArray(drafts) ? drafts.length : Object.keys(drafts ?? {}).length);
const one = Array.isArray(drafts) ? drafts.find((d: { matchdayId?: string }) => d.matchdayId === mdId) : null;
console.log(JSON.stringify(one ?? drafts?.[Object.keys(drafts ?? {})[0]!])?.slice(0, 900));
const sched = g.seasonState.disciplineSchedule.map((x: { matchdayId: string; discipline1?: { disciplineId: string }; discipline2?: { disciplineId: string } }) => `${x.matchdayId.replace(/.*matchday-/, "")}:${x.discipline1?.disciplineId}/${x.discipline2?.disciplineId}`);
console.log(sched.join(" "));
console.log(JSON.stringify(Object.keys(g.matchdayState ?? {})));
