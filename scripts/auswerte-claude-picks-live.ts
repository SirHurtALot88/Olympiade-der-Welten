/**
 * Auswertung echter Claude-Picks (Grund `claude_*`) im Liga-Draft eines Abbilds: Claude-Pick gegen Code-Top1 derselben Lage,
 * gemessen mit der Story-Wertung (`storyDelta`/`storyVerstoss`). Messwerkzeug, liest nur eine KOPIE (OLY_APP_SQLITE_PATH).
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/auswerte-claude-picks-live.ts <saveId> [bericht.json]
 */
import fs from "node:fs";

async function main() {
  process.env.OLY_AUTO_EXPORT_SAVES = "0";
  process.env.OLY_AUTO_EXPORT_PUSH = "0";
  const saveId = process.argv[2]!;
  const out = process.argv[3];
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const story = await import("@/lib/ai/organic-squad/draft-story");
  const gs = createPersistenceService().getSaveById(saveId)!.gameState as any;
  const byId = new Map<string, any>(gs.players.map((p: any) => [p.id, p]));
  const teamName = new Map<string, string>(gs.teams.map((t: any) => [t.teamId, t.name]));
  const optik = story.ladeSpielerOptik();
  const verlauf: any[] = gs.seasonState.ligaDraft.verlauf;
  const kontexte = new Map<string, any>();
  const k = (t: string) => (kontexte.get(t) ?? (kontexte.set(t, story.baueStoryKontext(gs, t)), kontexte.get(t)));
  const rows: any[] = [];
  const perTeam: Record<string, any> = {};
  for (const e of verlauf) {
    if (e.art !== "pick" || !e.playerId) continue;
    const p = byId.get(e.playerId);
    if (!p) continue;
    const kt = k(e.teamId);
    const sd = story.storyDelta(kt, p, optik);
    const v = story.storyVerstoss(kt, p, optik);
    const code1 = e.top3?.[0]?.playerId;
    const c1 = code1 ? byId.get(code1) : null;
    const claude = /^claude/.test(e.grund ?? "");
    const t = (perTeam[e.teamId] ??= { team: teamName.get(e.teamId), n: 0, claude: 0, gleich: 0, sdClaude: 0, sdCode1: 0, vClaude: 0, vCode1: 0 });
    t.n++;
    if (claude && c1) {
      t.claude++;
      if (code1 === e.playerId) t.gleich++;
      t.sdClaude += sd; t.sdCode1 += story.storyDelta(kt, c1, optik);
      if (v.verstoss) t.vClaude++;
      if (story.storyVerstoss(kt, c1, optik).verstoss) t.vCode1++;
      if (code1 !== e.playerId) rows.push({ team: e.teamId, teamName: teamName.get(e.teamId), nr: e.pickNr, claude: p.name, claudeRasse: p.race, claudeKlasse: p.className, claudeUnter: p.subclasses, claudeEig: [...(p.traitsPositive ?? []), ...(p.traitsNegative ?? [])], claudeGes: p.alignment, claudeOvr: p.rating, claudeSd: +sd.toFixed(2), claudeMw: p.marketValue, code1: c1.name, code1Rasse: c1.race, code1Klasse: c1.className, code1Unter: c1.subclasses, code1Eig: [...(c1.traitsPositive ?? []), ...(c1.traitsNegative ?? [])], code1Ges: c1.alignment, code1Ovr: c1.rating, code1Sd: +story.storyDelta(kt, c1, optik).toFixed(2), code1Mw: c1.marketValue, grund: e.grund });
    }
  }
  const sum = Object.values(perTeam);
  const tot = (f: (t: any) => number) => sum.reduce((a, t) => a + f(t), 0);
  console.log("Claude-Picks", tot((t) => t.claude), "gleich wie Code-Top1", tot((t) => t.gleich), "Ø storyDelta Claude", (tot((t) => t.sdClaude) / tot((t) => t.claude)).toFixed(3), "Code1", (tot((t) => t.sdCode1) / tot((t) => t.claude)).toFixed(3), "Verstöße Claude", tot((t) => t.vClaude), "Code1", tot((t) => t.vCode1));
  for (const t of sum.sort((a, b) => a.team.localeCompare(b.team))) console.log(t.team.padEnd(26), t.claude, t.gleich, (t.sdClaude / Math.max(1, t.claude)).toFixed(2), (t.sdCode1 / Math.max(1, t.claude)).toFixed(2));
  if (out) fs.writeFileSync(out, JSON.stringify({ perTeam, rows }, null, 1));
}
main().catch((e) => { console.error(e); process.exit(1); });
