// Spielende-Sichtprüfung (13.12.): zieht aus einer SPIELSTAND-KOPIE (OLY_APP_SQLITE_PATH, nie der echte Stand) die echten Teams, Kader,
// Eignungen und die Liga-Tabelle des gesteuerten Teams als JSON für die Harness-Aufnahme (scripts/aufnahme-spielende-13-12.mjs).
//   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/spielende-daten-extrahieren.ts <saveId> <teamId> <matchdayId> <ausgabe.json>
import { writeFileSync } from "node:fs";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const [saveId, teamId, matchdayId, aus] = process.argv.slice(2);
if (!saveId || !teamId || !matchdayId || !aus) throw new Error("Nutzung: tsx spielende-daten-extrahieren.ts <saveId> <teamId> <matchdayId> <aus.json>");
const gs = createPersistenceService().getSaveById(saveId)!.gameState;
const ss = gs.seasonState!;
const fx = (ss.schedule ?? []).find((f) => f.matchdayId === matchdayId && (f.homeTeamId === teamId || f.awayTeamId === teamId))!;
const stufe = fx.leagueTier;
const ligaTeams = new Set((ss.schedule ?? []).filter((f) => f.matchdayId === matchdayId && f.leagueTier === stufe).flatMap((f) => [f.homeTeamId, f.awayTeamId]));
const portrait = (p: { id: string; portraitUrl?: string | null }) => {
  if (typeof p.portraitUrl === "string" && p.portraitUrl.startsWith("/")) return p.portraitUrl;
  const slug = p.id.toLowerCase().match(/^player-\d+-(.+)$/)?.[1];
  return slug ? `/portraits/${slug}.jpg` : null;
};
const team = (id: string) => {
  const t = gs.teams.find((x) => x.teamId === id)!;
  const ids = gs.rosters.filter((r) => r.teamId === id).map((r) => r.playerId);
  const spieler = gs.players
    .filter((p) => ids.includes(p.id))
    .map((p) => ({ id: p.id, n: p.name, klasse: p.className ?? null, portrait: portrait(p as never), rating: p.disciplineRatings ?? {} }));
  return { teamId: id, name: t.name, kurz: t.shortCode, ki: ss.teamControlSettings?.[id]?.controlMode === "ai", spieler };
};
const tabelle = [...ligaTeams].map((id) => {
  const z = (ss.standings as unknown as Record<string, { points: number; rank: number }>)[id]!;
  const t = gs.teams.find((x) => x.teamId === id)!;
  return { teamId: id, name: t.name, kurz: t.shortCode, rang: z.rank, punkte: z.points };
});
const gegner = fx.homeTeamId === teamId ? fx.awayTeamId : fx.homeTeamId;
const andere = [...ligaTeams].filter((id) => id !== teamId && id !== gegner).slice(0, 2);
writeFileSync(aus, JSON.stringify({ heimTeamId: fx.homeTeamId, gastTeamId: fx.awayTeamId, ownTeamId: teamId, ligaName: "Liga 2", teams: [teamId, gegner, ...andere].map(team), tabelle }, null, 1));
console.log("geschrieben", aus, tabelle.length, "Teams in der Liga");
process.exit(0);
