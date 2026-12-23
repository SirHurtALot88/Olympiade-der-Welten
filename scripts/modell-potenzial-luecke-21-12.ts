/**
 * POTENZIAL-LUECKE JE LIGA, ALTER UND STAERKE (21.12. abends, Auftrag Chris: "warum wachsen die in Liga 2 so ab, hohes Potenzial oder jung?", "Aeltere sollen kaum noch Luft haben").
 * Liest einen Spielstand (Kopie!) und zeigt je Gruppe (Liga 1, Liga 2, Ausland, freier Pool) Staerke (Gesamtwert), Potenzial und Luecke (= Potenzial - Gesamtwert, mindestens 0).
 *   OLY_APP_SQLITE_PATH=/tmp/ent/draft.sqlite npx tsx scripts/modell-potenzial-luecke-21-12.ts
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const { schattenSpielerIds } = await import("@/lib/schatten/schatten-spielstand");
  const { resolvePlayerPotentialRecordForProgression } = await import("@/lib/scouting/player-potential-ceiling-service");
  const { gesamtwertVonSpieler } = await import("@/lib/alter/welt-staerke");
  const { alterVonSpieler } = await import("@/lib/alter/lebenslauf");
  const p = createPersistenceService();
  const id = p.listSaves().map((s) => s.saveId).find((x) => p.getSaveById(x)!.gameState.teams.length >= 40) ?? p.listSaves()[0]!.saveId;
  const gs = p.getSaveById(id)!.gameState;
  const team = new Map(gs.rosters.map((r) => [r.playerId, r.teamId] as const));
  const ausland = schattenSpielerIds(gs);
  type Z = { gruppe: string; alter: number; g: number; pot: number; l: number };
  const z: Z[] = [];
  for (const pl of gs.players) {
    const g = gesamtwertVonSpieler(pl);
    const pot = resolvePlayerPotentialRecordForProgression({ gameState: gs, player: pl })?.hiddenPotentialScore;
    const alter = alterVonSpieler(gs, pl.id);
    if (g == null || typeof pot !== "number" || alter == null) continue;
    const t = team.get(pl.id);
    const gruppe = t ? (getLeagueOf(gs, t) === "liga2" ? "Liga 2" : "Liga 1") : ausland.has(pl.id) ? "Ausland" : "Pool";
    z.push({ gruppe, alter, g, pot, l: Math.max(0, pot - g) });
  }
  const r = (x: number, s = 1) => Math.round(x * 10 ** s) / 10 ** s;
  const mit = (a: Z[], f: (x: Z) => number) => (a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : 0);
  const stufen: Array<[string, (a: number) => boolean]> = [["<=20", (a) => a <= 20], ["21-23", (a) => a >= 21 && a <= 23], ["24-27", (a) => a >= 24 && a <= 27], ["28-30", (a) => a >= 28 && a <= 30], ["31-32", (a) => a >= 31 && a <= 32], [">=33", (a) => a >= 33]];
  console.log(`Spielstand ${id}, ${z.length} Spieler`);
  console.log("\nJE GRUPPE: n | Ø Alter | Ø Staerke | Ø Potenzial | Ø Luecke | Anteil Luecke >= 15");
  for (const g of ["Liga 1", "Liga 2", "Ausland", "Pool"]) {
    const a = z.filter((x) => x.gruppe === g);
    console.log(g.padEnd(8), String(a.length).padStart(5), r(mit(a, (x) => x.alter)), r(mit(a, (x) => x.g)), r(mit(a, (x) => x.pot)), r(mit(a, (x) => x.l)), `${r((100 * a.filter((x) => x.l >= 15).length) / Math.max(1, a.length), 0)} %`);
  }
  console.log("\nLUECKE JE GRUPPE UND ALTER (Ø Luecke, n in Klammern)");
  console.log(["Alter".padEnd(7), ...["Liga 1", "Liga 2", "Ausland", "Pool", "ALLE"].map((x) => x.padStart(11))].join(" "));
  for (const [name, f] of stufen) {
    const zeile = ["Liga 1", "Liga 2", "Ausland", "Pool", "ALLE"].map((g) => {
      const a = z.filter((x) => f(x.alter) && (g === "ALLE" || x.gruppe === g));
      return `${r(mit(a, (x) => x.l))} (${a.length})`.padStart(11);
    });
    console.log([name.padEnd(7), ...zeile].join(" "));
  }
  console.log("\nLUECKE JE STAERKE-DRITTEL (innerhalb des Alters-Blocks, alle Spieler): schwach / mittel / stark, Ø Luecke");
  const sortiert = [...z].sort((a, b) => a.g - b.g);
  const gr = (x: Z) => (sortiert.indexOf(x) < sortiert.length / 3 ? 0 : sortiert.indexOf(x) < (2 * sortiert.length) / 3 ? 1 : 2);
  const idx = new Map(sortiert.map((x, i) => [x, i] as const));
  const drittel = (x: Z) => (idx.get(x)! < sortiert.length / 3 ? 0 : idx.get(x)! < (2 * sortiert.length) / 3 ? 1 : 2);
  void gr;
  for (const [name, f] of stufen) {
    const cols = [0, 1, 2].map((d) => {
      const a = z.filter((x) => f(x.alter) && drittel(x) === d);
      return `${r(mit(a, (x) => x.l))} (Pot ${r(mit(a, (x) => x.pot), 0)}, n ${a.length})`.padStart(24);
    });
    console.log(name.padEnd(7), cols.join(" "));
  }
  console.log("\nANTEIL JE ALTER: Luecke < 3 (kaum Luft) / Luecke >= 10 (viel Luft) / Luecke >= 20 in Prozent; dahinter dasselbe nur fuer das schwaechste Drittel der Welt");
  const schwach = new Set(sortiert.slice(0, Math.floor(sortiert.length / 3)));
  const anteil = (a: Z[], f: (x: Z) => boolean) => `${r((100 * a.filter(f).length) / Math.max(1, a.length), 0)}`.padStart(3);
  for (const [name, f] of stufen) {
    const a = z.filter((x) => f(x.alter));
    const b = a.filter((x) => schwach.has(x));
    console.log(name.padEnd(7), `alle: ${anteil(a, (x) => x.l < 3)} / ${anteil(a, (x) => x.l >= 10)} / ${anteil(a, (x) => x.l >= 20)}   schwach (n ${b.length}): ${anteil(b, (x) => x.l < 3)} / ${anteil(b, (x) => x.l >= 10)} / ${anteil(b, (x) => x.l >= 20)}`);
  }
  const pot = z.map((x) => x.pot).sort((a, b) => a - b);
  console.log("\nPotenzial-Verteilung: p10", r(pot[Math.floor(pot.length * 0.1)]!), "p50", r(pot[Math.floor(pot.length * 0.5)]!), "p90", r(pot[Math.floor(pot.length * 0.9)]!), "max", r(pot[pot.length - 1]!));
  const nullLuecke = z.filter((x) => x.l < 0.5).length;
  console.log(`Spieler ohne Luft (Luecke < 0,5): ${nullLuecke} (${r((100 * nullLuecke) / z.length)} %)`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
