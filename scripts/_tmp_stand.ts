import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { klubGeldplan } from "@/lib/finance/klub-geldplan";
import { fuehreKiSchuldenVerkaufAus } from "@/lib/ai/ki-schulden-verkauf";
import { getLeagueOf } from "@/lib/season/league-split";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { writeFileSync } from "node:fs";

const p = createPersistenceService();
const saveId = [...p.listSaves()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0]!.saveId;
const roh = p.getSaveById(saveId)!.gameState;
const neu = <T,>(seasonId: string) => ({ seasonId, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" }) as T;
const s = { ...roh, seasonState: { ...roh.seasonState, klubGeldplan: neu<any>(roh.season.id), abstiegsKlausel: neu<any>(roh.season.id) } };

const t0 = performance.now();
const zeilen = s.teams.map((t) => {
  const g = klubGeldplan(s, t.teamId);
  const topf = (id: string) => g.toepfe.find((x) => x.id === id)!.betrag;
  return { code: t.shortCode, liga: getLeagueOf(s, t.teamId) === "liga2" ? 2 : 1, kader: s.rosters.filter((r) => r.teamId === t.teamId).length,
    kasse: g.kasse, ein: g.einnahmen, geh: g.gehaltJahr, raten: g.ratenJahr, apron: topf("apron"), rueck: topf("ruecklage"), tilgen: topf("schulden"),
    kauf: g.kaufGeld, grenze: g.gehaltsObergrenze, fehlt: g.fehlbetrag, leihen: g.leihen.betrag, grund: g.leihen.grund, muss: g.verkaufen.muss, warum: g.verkaufen.grund };
});
const ms = Math.round(performance.now() - t0);
writeFileSync(process.env.OUT!, JSON.stringify(zeilen));
console.log("plan40ms", ms, "phase", s.gamePhase, s.season.id);

if (process.env.VERKAUF) {
  p.saveSingleplayerState(saveId, s);
  const ki = s.teams.filter((t) => getTeamControlSettings(s, t.teamId)?.controlMode === "ai").map((t) => t.teamId);
  const t1 = performance.now();
  const e = fuehreKiSchuldenVerkaufAus({ saveId, seasonId: s.season.id, aiTeamIds: ki, persistence: p });
  console.log("verkauf s", Math.round(performance.now() - t1) / 1000, "klubs", e.klubs.length, "verkauft", e.verkauft.length, "rss MB", Math.round(process.resourceUsage().maxRSS / 1024));
}
