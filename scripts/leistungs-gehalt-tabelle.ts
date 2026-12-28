/**
 * TABELLE ZUM LEISTUNGS-GEHALT (28.12., `docs/regeln/forderung-aufschlag.md`): Forderungen vorher und nachher an einem Saisonende-Stand,
 * je Rang im Kader, Summe je Klub und Welt, wer seine besten sechs noch bezahlen kann. Kein Messlauf: nur Lesen und Rechnen an einer KOPIE.
 *
 *   npx tsx scripts/leistungs-gehalt-tabelle.ts --abbild /tmp/abbild.sqlite [--max 0.2]   (--max: anderen größten Aufschlag durchrechnen)
 */
import { copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GameState } from "@/lib/data/olyDataTypes";

const abbild = process.argv[process.argv.indexOf("--abbild") + 1];
if (!process.argv.includes("--abbild") || !abbild) {
  console.error("Aufruf: npx tsx scripts/leistungs-gehalt-tabelle.ts --abbild /tmp/abbild.sqlite");
  process.exit(1);
}
const kopie = join(tmpdir(), "leistungsgehalt-arbeitskopie.sqlite");
for (const rest of ["-wal", "-shm"]) rmSync(kopie + rest, { force: true });
copyFileSync(abbild, kopie);
process.env.OLY_APP_SQLITE_PATH = kopie;
process.env.OLY_AUTO_EXPORT_SAVES = "0";
process.env.OLY_AUTO_EXPORT_PUSH = "0";

const summe = (x: number[]) => x.reduce((a, b) => a + b, 0);
const median = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)] ?? 0;
const pct = (a: number, b: number) => `${b ? ((a / b - 1) * 100).toFixed(1) : "0"} %`;
const z = (x: number) => x.toFixed(1);

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { aktualisiereLeistungsGehalt, leistungsPunkte } = await import("@/lib/contracts/leistungs-gehalt-spielstand");
  const { leistungsZuschlaege, LEISTUNGS_GEHALT } = await import("@/lib/contracts/leistungs-gehalt");
  if (process.argv.includes("--max")) (LEISTUNGS_GEHALT as { max: number }).max = Number(process.argv[process.argv.indexOf("--max") + 1]);
  const { normaleGehaltsForderung } = await import("@/lib/contracts/normale-forderung");
  const { vertragsCharakterVon } = await import("@/lib/persoenlichkeit/vertrags-charakter");
  const { estimateTeamAnnualRevenue } = await import("@/lib/finance/loan-service");
  const { einnahmenVon } = await import("@/lib/schatten/schatten-kern");
  const { SCHATTEN_STAMM } = await import("@/lib/schatten/schatten-spielstand");

  const save = createPersistenceService().getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand im Abbild.");
  const roh = save.gameState as GameState;
  const seasonState = { ...roh.seasonState } as GameState["seasonState"];
  delete seasonState.leistungsGehaltRegel;
  delete seasonState.leistungsGehalt;
  const alt: GameState = { ...roh, seasonState };
  // Die Regel gilt nur in neuen Spielen; hier wird sie für die Rechnung ab Saisonbeginn eingetragen.
  const stempel = { seasonId: seasonState.seasonId ?? alt.season.id, ursprung: "neu" as const, wechsel: [{ ab: null, format: "neu" as const }] };
  const neu = aktualisiereLeistungsGehalt({ ...alt, seasonState: { ...seasonState, leistungsGehaltRegel: stempel } });
  const buch = neu.seasonState.leistungsGehalt;
  if (!buch) throw new Error(`Keine Punkte in ${alt.season.id}: Stand nach dem Saisonwechsel?`);
  const zu = leistungsZuschlaege(buch);
  console.log(`\nStand ${alt.season.id}: Ausgleich ${buch.rest} (die übrigen), ${zu.size} Spieler mit Aufschlag, Wertungen ${buch.gruppen.map((g) => g.n).join("/")}, Speicher ${(JSON.stringify(buch).length / 1024).toFixed(1)} KB`);

  const punkte = new Map(leistungsPunkte(alt).flatMap((m) => [...m]));
  const spieler = new Map(alt.players.map((p) => [p.id, p] as const));
  const stamm = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
  type Klub = { name: string; welt: "Liga" | "Ausland"; ids: string[]; gehalt: number; einnahmen: number };
  const klubs: Klub[] = alt.teams.map((t) => {
    const r = alt.rosters.filter((x) => x.teamId === t.teamId);
    return { name: t.name, welt: "Liga", ids: r.map((x) => x.playerId), gehalt: summe(r.map((x) => x.salary ?? 0)), einnahmen: estimateTeamAnnualRevenue(alt, t.teamId) };
  });
  for (const t of alt.schattenWelt?.teams ?? []) {
    const s = stamm.get(t.id);
    if (s) klubs.push({ name: s.name, welt: "Ausland", ids: t.spieler.map((v) => v.p), gehalt: summe(t.spieler.map((v) => v.g)), einnahmen: einnahmenVon(s, 1) });
  }
  const fAlt = new Map<string, number>();
  const fNeu = new Map<string, number>();
  for (const k of klubs) {
    for (const id of k.ids) {
      fAlt.set(id, normaleGehaltsForderung(alt, spieler.get(id)));
      fNeu.set(id, normaleGehaltsForderung(neu, spieler.get(id)));
    }
  }

  for (const welt of ["Liga", "Ausland"] as const) {
    const eigene = klubs.filter((k) => k.welt === welt && k.ids.length > 0);
    const ids = eigene.flatMap((k) => k.ids);
    console.log(`\n${welt}: ${eigene.length} Klubs, Forderungen Summe ${z(summe(ids.map((i) => fAlt.get(i)!)))} → ${z(summe(ids.map((i) => fNeu.get(i)!)))} (${pct(summe(ids.map((i) => fNeu.get(i)!)), summe(ids.map((i) => fAlt.get(i)!)))})`);
    console.log("| Rang im Kader (nach Punkten) | Spieler | Forderung vorher (Schnitt) | nachher | Änderung |\n|---|---|---|---|---|");
    const raenge: Array<[string, number, number]> = [["1", 0, 1], ["2–3", 1, 3], ["4–6", 3, 6], ["7–9", 6, 9], ["ab 10", 9, 99]];
    for (const [label, von, bis] of raenge) {
      const g = eigene.flatMap((k) => [...k.ids].sort((a, b) => (punkte.get(b) ?? 0) - (punkte.get(a) ?? 0)).slice(von, bis));
      const a = summe(g.map((i) => fAlt.get(i)!)) / g.length;
      const b = summe(g.map((i) => fNeu.get(i)!)) / g.length;
      console.log(`| ${label} | ${g.length} | ${z(a)} | ${z(b)} | ${pct(b, a)} |`);
    }
    const jeKlub = eigene.map((k) => summe(k.ids.map((i) => fNeu.get(i)!)) / Math.max(1e-9, summe(k.ids.map((i) => fAlt.get(i)!))) - 1);
    console.log(`Klubsumme: Änderung von ${(Math.min(...jeKlub) * 100).toFixed(1)} % bis ${(Math.max(...jeKlub) * 100).toFixed(1)} %, Mitte ${(median(jeKlub) * 100).toFixed(1)} %`);
    // Budget: Einnahmen, auf die heutige mittlere Gehaltslast der Welt geeicht (die Schätzung selbst hat eine eigene Skala).
    const last = median(eigene.filter((k) => k.einnahmen > 0).map((k) => k.gehalt / k.einnahmen));
    const beste = (k: Klub) => [...k.ids].sort((a, b) => (punkte.get(b) ?? 0) - (punkte.get(a) ?? 0)).slice(0, 6);
    for (const anteil of [0.7, 0.85, 1]) {
      const n = (f: Map<string, number>) => eigene.filter((k) => summe(beste(k).map((i) => f.get(i)!)) <= anteil * last * k.einnahmen).length;
      console.log(`Beste sechs passen in ${Math.round(anteil * 100)} % des Gehaltsrahmens: ${n(fAlt)} → ${n(fNeu)} von ${eigene.length}`);
    }
    const sechs = eigene.map((k) => ({ k, d: summe(beste(k).map((i) => fNeu.get(i)!)) - summe(beste(k).map((i) => fAlt.get(i)!)), a: summe(beste(k).map((i) => fAlt.get(i)!)) })).sort((x, y) => y.d / y.a - x.d / x.a);
    console.log(`Beste sechs teurer: Mitte ${(median(sechs.map((s) => s.d / s.a)) * 100).toFixed(1)} %, am stärksten ${sechs.slice(0, 3).map((s) => `${s.k.name} +${z(s.d)} C (${((s.d / s.a) * 100).toFixed(0)} %)`).join(", ")}`);
  }

  const alle = [...fAlt.keys()];
  console.log(`\nWelt: ${z(summe(alle.map((i) => fAlt.get(i)!)))} → ${z(summe(alle.map((i) => fNeu.get(i)!)))} (${pct(summe(alle.map((i) => fNeu.get(i)!)), summe(alle.map((i) => fAlt.get(i)!)))})`);
  const diff = alle.map((i) => ({ i, d: fNeu.get(i)! - fAlt.get(i)! })).sort((a, b) => b.d - a.d);
  const zeile = (x: { i: string }) => `| ${spieler.get(x.i)!.name} | ${z(punkte.get(x.i) ?? 0)} | ${z(spieler.get(x.i)!.marketValue ?? 0)} | ${z(fAlt.get(x.i)!)} | ${z(fNeu.get(x.i)!)} |`;
  console.log("\n| Extremfälle (größter Sprung oben, größter Abschlag unten) | PP | Marktwert | vorher | nachher |\n|---|---|---|---|---|");
  for (const x of [...diff.slice(0, 5), ...diff.slice(-3)]) console.log(zeile(x));
  console.log(`Spieler über 2 × Marktwert: ${alle.filter((i) => fAlt.get(i)! > 2 * (spieler.get(i)!.marketValue ?? 0)).length} → ${alle.filter((i) => fNeu.get(i)! > 2 * (spieler.get(i)!.marketValue ?? 0)).length}`);
  const typen = new Map<string, number>();
  for (const p of alt.players) typen.set(vertragsCharakterVon(p), (typen.get(vertragsCharakterVon(p)) ?? 0) + 1);
  console.log(`Charaktere (${alt.players.length}): ${[...typen].map(([k, n]) => `${k} ${Math.round((n / alt.players.length) * 100)} %`).join(", ")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
