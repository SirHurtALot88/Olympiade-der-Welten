/* eslint-disable no-console */
/**
 * MESSUNG (21.12., Stempel `draftGeld`): unsere Ligen nach dem Startdraft aus einer gespeicherten Draft-Datenbank (`messe-geld-gebiet.ts --draft` legt sie an, `OLY_GELD_DB=...`).
 * Je Liga: Kader, Spieler unter 12, Ø Marktwert, Stars (MW >= 40), Anteil an allen Spielern ab MW 40 der Welt, unsere Plaetze unter den 30 Staerksten, Gehalt gegen feste Einnahmen, Restkasse.
 * Aufruf: OLY_GELD_DB=/tmp/x.sqlite node_modules/.bin/tsx scripts/schatten/messe-draft-unsere-liga.ts
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_APP_SQLITE_PATH = process.env.OLY_GELD_DB ?? "";

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const { festeEinnahmenFuer } = await import("@/lib/finance/gehalt-nach-einnahmen");
  const persistence = createPersistenceService();
  const saveId = persistence.listSaves().find((s) => s.name === "Draftmessung")!.saveId;
  const gs = persistence.getSaveById(saveId)!.gameState;
  const mw = new Map(gs.players.map((p) => [p.id, p.marketValue ?? 0] as const));
  const alle = [...mw.entries()].sort((a, b) => b[1] - a[1]);
  const ab40 = alle.filter(([, v]) => v >= 40).length;
  const top30 = new Set(alle.slice(0, 30).map(([id]) => id));
  const unsereIds = new Set(gs.rosters.map((r) => r.playerId));
  console.log(`Welt: ${gs.players.length} Spieler, ab MW 40: ${ab40}, davon bei uns ${[...unsereIds].filter((id) => (mw.get(id) ?? 0) >= 40).length}; von den 30 Staerksten bei uns ${[...top30].filter((id) => unsereIds.has(id)).length}`);
  for (const liga of ["liga1", "liga2"] as const) {
    const z = gs.teams
      .filter((t) => getLeagueOf(gs, t.teamId) === liga)
      .map((t) => {
        const k = gs.rosters.filter((r) => r.teamId === t.teamId);
        const m = k.map((r) => mw.get(r.playerId) ?? 0);
        return { n: k.length, mw: m.reduce((a, b) => a + b, 0), stars: m.filter((v) => v >= 40).length, gehalt: k.reduce((s, r) => s + (r.salary ?? 0), 0), fest: festeEinnahmenFuer(gs, t.teamId), kasse: t.cash ?? 0 };
      });
    const N = z.length;
    const sum = (f: (x: (typeof z)[number]) => number) => z.reduce((s, x) => s + f(x), 0);
    const spieler = Math.max(1, sum((x) => x.n));
    console.log(`${liga}: Teams ${N} | Kader Ø ${(spieler / N).toFixed(1)} (unter 12: ${z.filter((x) => x.n < 12).length}) | Ø MW ${(sum((x) => x.mw) / spieler).toFixed(1)} | Stars/Team ${(sum((x) => x.stars) / N).toFixed(2)} (gesamt ${sum((x) => x.stars)}) | Gehalt Ø ${(sum((x) => x.gehalt) / N).toFixed(1)} | feste Ø ${(sum((x) => x.fest) / N).toFixed(1)} | Gehalt/fest ${((sum((x) => x.gehalt) / sum((x) => x.fest)) * 100).toFixed(0)} % | Kasse Ø ${(sum((x) => x.kasse) / N).toFixed(0)}`);
  }
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
