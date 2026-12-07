/**
 * LIGA-GUV ZERLEGEN (07.12., Chris: „bei 0,99 ist die GuV der Ligen einfach zu stark … prüfe mal um wie viel % man das runter regeln muss“).
 * Reine Messung, schreibt nichts. Liest DIESELBE Rechnung wie die Spalte „GuV p.a.“ der Liga-Finanzseite (`resolveSeasonGuvByTeam` →
 * `buildSeasonGuv`, `lib/foundation/finances/use-finances-league-table.ts`) und zerlegt sie je Posten.
 *
 *   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/zerlege-liga-guv.ts <saveId> [--json datei]
 *   npx tsx scripts/zerlege-liga-guv.ts --lauf <messlauf.json> ...     (GuV je Saison aus `miss-teamfinanzen-saison.ts`)
 */
import fs from "node:fs";

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resolveSeasonGuvByTeam } from "@/lib/finance/season-guv-resolver";
import { getLeagueOf } from "@/lib/season/league-split";
import { gueltigerSponsorStempel, sponsorRegelFuer } from "@/lib/resolve/sponsor-regel";
import { topfStandFuer } from "@/lib/sponsors/sponsor-topf-buchung";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2) : 0;
};
const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

const arg = (n: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

if (arg("lauf")) {
  for (const datei of process.argv.slice(2).filter((a, i, all) => all[i - 1] === "--lauf")) {
    const run = JSON.parse(fs.readFileSync(datei, "utf8")) as { phasen: Record<string, { guv?: Record<string, { guv: { guv: number; posten?: Array<{ key: string; amount: number; counted?: boolean }> } }>; sponsorTopf?: { kaderErsatz: number; topf: number } | null }> };
    for (const s of [1, 2, 3]) {
      const ab = run.phasen[`s${s}_04_nach_abschluss`];
      const topf = run.phasen[`s${s}_03_nach_spieltagen`]?.sponsorTopf;
      if (!ab?.guv) continue;
      const g = Object.values(ab.guv).map((x) => x.guv.guv);
      const sp = Object.values(ab.guv).map((x) => (x.guv.posten ?? []).filter((p) => p.key.startsWith("sponsor") && p.counted !== false).reduce((a, p) => a + (p.amount ?? 0), 0));
      console.log(`${datei} S${s}: GuV Mittel ${f1(mean(g))}, Median ${f1(median(g))}, Spanne ${f1(Math.min(...g))} bis ${f1(Math.max(...g))}; Sponsor Mittel ${f1(mean(sp))}; Kader-Ersatz je Team ${topf ? f1(topf.kaderErsatz / g.length) : "–"}; Kuerzung fuer GuV 0: ${f1((mean(g) / Math.max(1, mean(sp))) * 100)} % des Sponsorgelds`);
    }
  }
  process.exit(0);
}

const saveId = process.argv[2];
if (!saveId) throw new Error("Aufruf: <saveId>");
const g = createPersistenceService().getSaveById(saveId)!.gameState;
const guv = resolveSeasonGuvByTeam(g);
const stand = topfStandFuer(g);
const stempel = gueltigerSponsorStempel(g);
const keys = new Set<string>();
const zeilen = g.teams.map((t) => {
  const x = guv.get(t.teamId)!;
  const je: Record<string, number> = {};
  for (const p of x.posten) {
    keys.add(p.key);
    if (!p.counted) continue;
    je[p.key] = (je[p.key] ?? 0) + (p.amount ?? 0);
  }
  return { id: t.teamId, name: t.name, liga: getLeagueOf(g, t.teamId), guv: x.guv, einnahmen: x.einnahmen, ausgaben: x.ausgaben, je };
});
const posten = [...keys];
console.log(`Spielstand ${saveId}, ${g.season.id}, Sponsor-Regel ${sponsorRegelFuer(g)}, Topf ${stand ? (stand.eingefroren ? "eingefroren" : "vorlaeufig") : "–"} ${f1(stand?.topf ?? 0)} C, Faktor ${stempel?.saisonfaktor ?? "–"}`);
console.log(`\n| Team | Liga | GuV | ${posten.join(" | ")} |`);
console.log(`|---|---|---:|${posten.map(() => "---:").join("|")}|`);
for (const z of [...zeilen].sort((a, b) => b.guv - a.guv)) console.log(`| ${z.name} | ${z.liga} | ${f1(z.guv)} | ${posten.map((k) => f1(z.je[k] ?? 0)).join(" | ")} |`);
const g1 = zeilen.map((z) => z.guv);
console.log(`\nGuV: Mittel ${f1(mean(g1))}, Median ${f1(median(g1))}, Spanne ${f1(Math.min(...g1))} bis ${f1(Math.max(...g1))}, im Plus ${g1.filter((x) => x > 0).length} von ${g1.length}`);
for (const liga of ["liga1", "liga2"]) {
  const z = zeilen.filter((x) => x.liga === liga);
  console.log(`  ${liga}: GuV Mittel ${f1(mean(z.map((x) => x.guv)))}, Median ${f1(median(z.map((x) => x.guv)))}`);
}
console.log(`Posten-Mittel: ${posten.map((k) => `${k} ${f1(mean(zeilen.map((z) => z.je[k] ?? 0)))}`).join(", ")}`);
const sponsorKeys = posten.filter((k) => /sponsor/i.test(k));
const sp = zeilen.map((z) => sum(sponsorKeys.map((k) => z.je[k] ?? 0)));
const k = mean(g1) / Math.max(1e-9, mean(sp));
console.log(`Sponsor-Posten (${sponsorKeys.join(", ")}): Mittel ${f1(mean(sp))} C. Kuerzung fuer Liga-Mittel GuV 0: ${f1(k * 100)} % des Sponsorgelds.`);
for (const liga of ["liga1", "liga2"]) {
  const idx = zeilen.map((z, i) => (z.liga === liga ? i : -1)).filter((i) => i >= 0);
  const kl = mean(idx.map((i) => g1[i]!)) / Math.max(1e-9, mean(idx.map((i) => sp[i]!)));
  console.log(`  ${liga}: Kuerzung ${f1(kl * 100)} %`);
}
// Schere nach der Kuerzung: reichstes gegen aermstes Budget-Viertel (Startbudget), GuV nach Kuerzung
const budget = new Map(g.teams.map((t) => [t.teamId, t.budget ?? 0] as const));
const nach = zeilen.map((z, i) => ({ id: z.id, b: budget.get(z.id) ?? 0, guv: z.guv - k * sp[i]! })).sort((a, b) => b.b - a.b);
const v = Math.floor(nach.length / 4);
console.log(`Nach Kuerzung ${f1(k * 100)} %: GuV Mittel ${f1(mean(nach.map((x) => x.guv)))}, Spanne ${f1(Math.min(...nach.map((x) => x.guv)))} bis ${f1(Math.max(...nach.map((x) => x.guv)))}; reichstes Budget-Viertel ${f1(mean(nach.slice(0, v).map((x) => x.guv)))}, aermstes ${f1(mean(nach.slice(-v).map((x) => x.guv)))}`);
if (arg("json")) fs.writeFileSync(arg("json")!, JSON.stringify({ zeilen, k }, null, 2));
