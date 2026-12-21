/**
 * MESSWERKZEUG ZUKUNFTSAUFSCHLAG (21.12., Stempel `marktwertAufschlag`, Doku `docs/regeln/marktwert.md`). Reine Rechnung am Abbild, KEIN Saisonlauf.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/marktwert-aufschlag-tabelle.ts
 *
 * Teil 1: Marktwert nach Alter und Potenzial fuer einen Spieler gegebener Staerke (Hype 0,5; in Klammern Hype 0 bis 1), ohne und mit Aufschlag, dazu der Faktor.
 * Teil 2: Welt am Abbild: Summe Marktwert ohne/mit Aufschlag, Verteilung des Faktors nach Alter, Verhaeltnis Marktwert zu Leistungswert je Altersgruppe, Preise der oberen Talente.
 * Teil 3: Staerke bei Leistungswert 15 bis 20 (Frage Chris 21.12.).
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { baueLwKurve, aufschlagFaktorFuer, marktwertTeileFuer, MW_ZAHLEN } from "@/lib/marktwert/marktwert-kern";
import { marktwertZerlegungFuer, staerkeVon } from "@/lib/marktwert/marktwert-spielstand";
import { altersZufall } from "@/lib/training/entwicklung-alter";

const p = createPersistenceService();
const save = p.listSaves().at(-1)!;
const gs: any = p.getSaveById(save.saveId)!.gameState;
const pot = new Map<string, number>((gs.playerPotential ?? []).map((e: any) => [e.playerId, e.hiddenPotentialScore]));
const punkte = gs.players.map((x: any) => ({ staerke: staerkeVon(x), lw: x.marketValue })).filter((x: any) => x.staerke != null && x.lw > 0);
const kurve = baueLwKurve(punkte);
const rd = (x: number, n = 1) => Number(x.toFixed(n));
const q = (xs: number[], f: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(f * (s.length - 1))] ?? 0; };

function mw(alter: number, staerke: number, potenzial: number, hype01: number, mitAufschlag: boolean) {
  const wahre = Math.max(0, potenzial - staerke);
  const sicht = MW_ZAHLEN.sicht.find((z) => alter <= z[0])![1];
  const typ = MW_ZAHLEN.typLuecke.find((z) => alter <= z[0])![1];
  const marktLuecke = sicht * wahre + (1 - sicht) * typ * (MW_ZAHLEN.hype[0] + (MW_ZAHLEN.hype[1] - MW_ZAHLEN.hype[0]) * hype01);
  const aufschlag = mitAufschlag ? aufschlagFaktorFuer({ alter, rating: staerke, wahreLuecke: wahre, hype01 }) : 1;
  const t = marktwertTeileFuer({ lw: kurve(staerke), alter, rating: staerke, marktLuecke, leistung: 0, ruf: MW_ZAHLEN.rufNull, lwVon: kurve, aufschlag });
  return { ziel: t.ziel, aufschlag, lw: kurve(staerke) };
}

console.log(`Abbild ${save.saveId}, ${gs.players.length} Spieler\n`);
console.log("## Teil 1: Marktwert nach Alter und Potenzial (Hype 0,5; Spanne Hype 0 bis 1 in Klammern)\n");
for (const staerke of [45, 51, 58, 65]) {
  console.log(`Staerke ${staerke} (Leistungswert ${rd(kurve(staerke))})`);
  console.log("| Alter | Potenzial | MW ohne | MW mit Aufschlag | Faktor (Hype 0 bis 1) |");
  console.log("|---|---|---|---|---|");
  for (const alter of [18, 19, 20, 22, 24]) {
    for (const potenzial of [staerke + 15, 70, 80, 90, 99].filter((x, i, a) => x > staerke && a.indexOf(x) === i)) {
      const o = mw(alter, staerke, potenzial, 0.5, false);
      const m = mw(alter, staerke, potenzial, 0.5, true);
      const lo = mw(alter, staerke, potenzial, 0, true).aufschlag;
      const hi = mw(alter, staerke, potenzial, 1, true).aufschlag;
      console.log(`| ${alter} | ${rd(potenzial, 0)} | ${rd(o.ziel)} | ${rd(m.ziel)} | x${rd(m.aufschlag, 2)} (${rd(lo, 2)} bis ${rd(hi, 2)}) |`);
    }
  }
  console.log("");
}

console.log("## Teil 2: Welt am Abbild\n");
const zeilen: Array<{ alter: number; staerke: number; pot: number; lw: number; ohne: number; mit: number; f: number }> = [];
for (const pl of gs.players) {
  // Saisonbeginn (Anteil 0): so sieht der Markt die Spieler im Draft eines neuen Spiels; das Abbild steht mitten in der ersten Saison, sein gleitendes Alter wuerde die Altersgruppen verschieben.
  const z = marktwertZerlegungFuer(gs, pl, MW_ZAHLEN, { g0: null, g1: null, anteil: 0 });
  const pt = pot.get(pl.id);
  if (z.alter == null || z.staerke == null || pt == null) continue;
  const f = aufschlagFaktorFuer({ alter: z.alter, rating: z.staerke, wahreLuecke: Math.max(0, pt - z.staerke), hype01: altersZufall(pl.id, "mw", "hype") });
  zeilen.push({ alter: z.alter, staerke: z.staerke, pot: pt, lw: z.lw, ohne: z.ziel, mit: z.ziel * f, f });
}
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
console.log(`Summe Leistungswert ${rd(sum(zeilen.map((z) => z.lw)), 0)}, Marktwert ohne Aufschlag ${rd(sum(zeilen.map((z) => z.ohne)), 0)}, mit Aufschlag ${rd(sum(zeilen.map((z) => z.mit)), 0)} (${rd((sum(zeilen.map((z) => z.mit)) / sum(zeilen.map((z) => z.ohne)) - 1) * 100, 2)} %)\n`);
console.log("| Altersgruppe | Spieler | Faktor Median | p90 | p99 | Max | MW/LW ohne | MW/LW mit |");
console.log("|---|---|---|---|---|---|---|---|");
for (const [a, b] of [[18, 18], [19, 19], [20, 20], [21, 22], [23, 23], [24, 26], [27, 99]]) {
  const r = zeilen.filter((z) => z.alter >= a && z.alter <= b);
  console.log(`| ${a}-${b} | ${r.length} | ${rd(q(r.map((z) => z.f), 0.5), 3)} | ${rd(q(r.map((z) => z.f), 0.9), 2)} | ${rd(q(r.map((z) => z.f), 0.99), 2)} | ${rd(Math.max(...r.map((z) => z.f)), 2)} | ${rd(sum(r.map((z) => z.ohne)) / sum(r.map((z) => z.lw)), 3)} | ${rd(sum(r.map((z) => z.mit)) / sum(r.map((z) => z.lw)), 3)} |`);
}
const jung = zeilen.filter((z) => z.alter < 24).sort((a, b) => b.mit - a.mit).slice(0, 8);
console.log("\nTeuerste Junge (Alter, Staerke, Potenzial, MW ohne, MW mit):");
for (const z of jung) console.log(`  ${rd(z.alter, 1)} J, Staerke ${rd(z.staerke)}, Pot ${rd(z.pot)}, ${rd(z.ohne)} -> ${rd(z.mit)} (x${rd(z.f, 2)})`);
console.log("\nNach Marktwert-Band ohne Aufschlag (Draft-Preislage): Spieler, davon unter 24 Jahre, Summe ohne -> mit, Anstieg");
for (const [a, b] of [[0, 15], [15, 30], [30, 60], [60, 1e9]]) {
  const r = zeilen.filter((z) => z.ohne >= a && z.ohne < b);
  const so = sum(r.map((z) => z.ohne)), sm = sum(r.map((z) => z.mit));
  console.log(`  MW ${a}-${b === 1e9 ? "mehr" : b}: ${r.length} Spieler, ${r.filter((z) => z.alter < 24).length} unter 24, ${rd(so, 0)} -> ${rd(sm, 0)} (+${rd((sm / so - 1) * 100, 1)} %)`);
}
const r18 = zeilen.filter((z) => z.alter === 18);
console.log(`\n18-Jaehrige (${r18.length}): MW Median ${rd(q(r18.map((z) => z.ohne), 0.5))} -> ${rd(q(r18.map((z) => z.mit), 0.5))}, p90 ${rd(q(r18.map((z) => z.ohne), 0.9))} -> ${rd(q(r18.map((z) => z.mit), 0.9))}, Anteil mit Faktor >= 1,2: ${rd((r18.filter((z) => z.f >= 1.2).length / r18.length) * 100, 1)} %`);

console.log("\n## Teil 3: Staerke je Leistungswert (alle Spieler, Abbild)\n");
for (const [a, b] of [[8, 12], [12, 15], [15, 20], [20, 30], [30, 50]]) {
  const xs = punkte.filter((x: any) => x.lw >= a && x.lw <= b).map((x: any) => x.staerke);
  console.log(`Leistungswert ${a} bis ${b}: ${xs.length} Spieler, Staerke p10 ${rd(q(xs, 0.1))} / Median ${rd(q(xs, 0.5))} / p90 ${rd(q(xs, 0.9))}`);
}
