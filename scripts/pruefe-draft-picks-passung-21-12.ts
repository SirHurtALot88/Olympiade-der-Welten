/* eslint-disable no-console */
/**
 * PRÜFUNG (21.12.): Passen die Draft-Picks zu den Teams? Je Spielstand und Team: Kader, Top-6-Leistungswert, Gesamtfit
 * (Ø `storyDelta` über die Draft-Picks), Meiden-Treffer, dazu die fünf besten Picks. Nur lesend; immer eine KOPIE der SQLite angeben.
 *   OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/pruefe-draft-picks-passung-21-12.ts [--teams C-S,D-P] [--liste]
 */
import { baueStoryKontext, ladeSpielerOptik, storyDelta, storyVerstoss } from "@/lib/ai/organic-squad/draft-story";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const argv = process.argv.slice(2);
const nurTeams = (argv[argv.indexOf("--teams") + 1] ?? "").split(",").filter(Boolean);
const optik = ladeSpielerOptik();
const p = createPersistenceService();
for (const s of (p as any).listSaves() as any[]) {
  const g: any = p.getSaveById(s.saveId ?? s.id)!.gameState;
  const tm = new Map<string, any>(g.players.map((x: any) => [x.id, x]));
  const name = new Map<string, string>(g.teams.map((t: any) => [t.teamId, t.name ?? t.teamName ?? t.teamId]));
  const v: any[] = g.seasonState.ligaDraft?.verlauf ?? [];
  const je = new Map<string, any[]>();
  for (const e of v) if (e.art === "pick" && e.playerId) (je.get(e.teamId) ?? je.set(e.teamId, []).get(e.teamId)!).push(e);
  console.log(`\n=== ${s.name ?? s.saveName} | ${je.size} Teams`);
  let fitSumme = 0, n = 0, verst = 0, fueller = 0;
  const zeilen: string[] = [];
  for (const [teamId, l] of je) {
    const k = baueStoryKontext(g, teamId);
    const sp = l.map((e) => tm.get(e.playerId)).filter(Boolean);
    const fit = sp.map((x) => storyDelta(k, x, optik));
    const vs = sp.filter((x) => storyVerstoss(k, x, optik).verstoss).length;
    const lw = sp.map((x) => x.marketValue ?? 0).sort((a, b) => b - a);
    const top6 = lw.slice(0, 6).reduce((a, b) => a + b, 0) / Math.min(6, lw.length);
    const f = fit.reduce((a, b) => a + b, 0) / fit.length;
    const schwach = lw.filter((x) => x < 8).length;
    fitSumme += f; n += 1; verst += vs; fueller += schwach;
    const beste = sp.map((x, i) => ({ x, f: fit[i]! })).sort((a, b) => b.f - a.f).slice(0, 3).map((o) => `${o.x.name} (${o.x.className}/${o.x.race}, LW ${(o.x.marketValue ?? 0).toFixed(0)})`).join("; ");
    const schlecht = sp.map((x, i) => ({ x, f: fit[i]! })).sort((a, b) => a.f - b.f).slice(0, 2).map((o) => `${o.x.name} (${o.x.className}/${o.x.race}, Fit ${o.f.toFixed(2)})`).join("; ");
    zeilen.push(`${teamId} ${name.get(teamId)} | Kader ${l.length} | Top6 ${top6.toFixed(1)} | Fit Ø ${f.toFixed(2)} | Meiden ${vs} | LW<8: ${schwach}`);
    if (nurTeams.includes(teamId)) zeilen.push(`    passt: ${beste}\n    passt schlecht: ${schlecht}`);
  }
  if (argv.includes("--liste") || nurTeams.length) console.log(zeilen.join("\n"));
  console.log(`Gesamtfit Ø je Team ${(fitSumme / n).toFixed(3)} | Meiden-Treffer je Team ${(verst / n).toFixed(2)} | Spieler mit LW<8 je Team ${(fueller / n).toFixed(2)}`);
}
process.exit(0);
