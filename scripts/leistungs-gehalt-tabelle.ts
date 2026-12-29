/**
 * BEISPIELE ZUR PERSOENLICHEN FORDERUNG (28.12., `docs/regeln/forderung-aufschlag.md`): Forderungen vorher und nachher an einem Saisonende-Stand:
 * Summe der Welt, Verteilung, sechs echte Beispiele mit Gruenden, Speicher und Rechenzeit. Kein Messlauf: nur Lesen und Rechnen an einer KOPIE.
 *
 *   npx tsx scripts/leistungs-gehalt-tabelle.ts --abbild /tmp/abbild.sqlite 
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
const z = (x: number) => x.toFixed(2);

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { aktualisiereLeistungsGehalt, istAufstrebendesTalent } = await import("@/lib/contracts/leistungs-gehalt-spielstand");
  const { lageSatz, leistungsGehaltLageFuer } = await import("@/lib/contracts/leistungs-gehalt");
  const { normaleGehaltsForderung } = await import("@/lib/contracts/normale-forderung");
  const { resolvePlayerEconomyContract } = await import("@/lib/foundation/player-economy-contract");
  const { alterVonSpieler } = await import("@/lib/alter/lebenslauf");
  const { pronomen } = await import("@/lib/text/pronomen");

  const save = createPersistenceService().getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand im Abbild.");
  const roh = save.gameState as GameState;
  const seasonState = { ...roh.seasonState } as GameState["seasonState"];
  delete seasonState.leistungsGehaltRegel;
  delete seasonState.leistungsGehalt;
  const alt: GameState = { ...roh, seasonState };
  // Die Regel gilt nur in neuen Spielen; hier wird sie für die Rechnung ab Saisonbeginn eingetragen.
  const stempel = { seasonId: seasonState.seasonId ?? alt.season.id, ursprung: "neu" as const, wechsel: [{ ab: null, format: "neu" as const }] };
  const start = performance.now();
  const neu = aktualisiereLeistungsGehalt({ ...alt, seasonState: { ...seasonState, leistungsGehaltRegel: stempel } });
  const dauer = performance.now() - start;
  const buch = neu.seasonState.leistungsGehalt;
  if (!buch) throw new Error(`Keine Punkte in ${alt.season.id}: Stand nach dem Saisonwechsel?`);
  console.log(`\nStand ${alt.season.id}: Ausgleich für alle ${buch.ausgleich}, ${Object.keys(buch.je).length} Spieler, Speicher ${(JSON.stringify(buch).length / 1024).toFixed(1)} KB, Rechnung ${dauer.toFixed(0)} ms`);

  const spieler = new Map(alt.players.map((p) => [p.id, p] as const));
  const liga = new Map(alt.rosters.map((r) => [r.playerId, r] as const));
  const zeilen = Object.keys(buch.je).flatMap((id) => {
    const p = spieler.get(id);
    if (!p) return [];
    const lage = leistungsGehaltLageFuer(neu, id)!;
    return [{ id, p, lage, vor: normaleGehaltsForderung(alt, p), nach: normaleGehaltsForderung(neu, p), mw: resolvePlayerEconomyContract({ player: p }).marketValue ?? 0, alter: alterVonSpieler(alt, id) ?? 0, hier: liga.get(id) }];
  });
  const summeVor = summe(zeilen.map((x) => x.vor));
  const summeNach = summe(zeilen.map((x) => x.nach));
  console.log(`Forderungen aller Spieler unter Vertrag: ${z(summeVor)} → ${z(summeNach)} (${pct(summeNach, summeVor)})`);
  const faktoren = zeilen.map((x) => x.lage.faktor).sort((a, b) => a - b);
  const q = (a: number) => faktoren[Math.floor(a * (faktoren.length - 1))];
  console.log(`Faktor: 5. Perzentil ${q(0.05)}, Median ${q(0.5)}, 95. Perzentil ${q(0.95)}, kleinster ${q(0)}, größter ${q(1)}`);

  const anteil = (f: (x: number) => boolean) => `${faktoren.filter(f).length} (${((faktoren.filter(f).length / faktoren.length) * 100).toFixed(1)} %)`;
  console.log(`Verteilung: über +15 % ${anteil((f) => f > 1.15)}, +5 bis +15 ${anteil((f) => f > 1.05 && f <= 1.15)}, −5 bis +5 ${anteil((f) => f >= 0.95 && f <= 1.05)}, −10 bis −5 ${anteil((f) => f >= 0.9 && f < 0.95)}, unter −10 % ${anteil((f) => f < 0.9)}`);
  // Wer kann seine besten sechs (nach Marktwert) noch bezahlen? Ihre Forderungen gegen 60 % der Gehaltssumme von heute plus 25 %.
  const { SCHATTEN_STAMM } = await import("@/lib/schatten/schatten-spielstand");
  const { einnahmenVon } = await import("@/lib/schatten/schatten-kern");
  const { estimateTeamAnnualRevenue } = await import("@/lib/finance/loan-service");
  const stamm = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
  const klubs = [
    ...alt.teams.map((t) => ({ welt: "Liga", ids: alt.rosters.filter((r) => r.teamId === t.teamId).map((r) => r.playerId), einnahmen: estimateTeamAnnualRevenue(alt, t.teamId) })),
    ...(alt.schattenWelt?.teams ?? []).flatMap((t) => (stamm.get(t.id) ? [{ welt: "Ausland", ids: t.spieler.map((v) => v.p), einnahmen: einnahmenVon(stamm.get(t.id)!, 1) }] : [])),
  ];
  const jeId = new Map(zeilen.map((x) => [x.id, x] as const));
  const gehalt = new Map<string, number>([...alt.rosters.map((r) => [r.playerId, r.salary ?? 0] as const), ...(alt.schattenWelt?.teams ?? []).flatMap((t) => t.spieler.map((v) => [v.p, v.g] as const))]);
  for (const welt of ["Liga", "Ausland"] as const) {
    const eigene = klubs.filter((k) => k.welt === welt && k.ids.length > 0);
    // Rahmen: die Einnahmen, auf die heutige mittlere Gehaltslast der Welt geeicht.
    const last = eigene.map((k) => summe(k.ids.map((i) => gehalt.get(i) ?? 0)) / Math.max(0.01, k.einnahmen)).sort((a, b) => a - b)[Math.floor(eigene.length / 2)]!;
    const kann = (feld: "vor" | "nach") => eigene.filter((k) => summe(k.ids.map((i) => jeId.get(i)).filter((x) => x != null).sort((a, b) => b!.mw - a!.mw).slice(0, 6).map((x) => x![feld])) <= 0.85 * last * k.einnahmen).length;
    console.log(`${welt}: beste sechs passen in 85 % des Gehaltsrahmens bei ${kann("vor")} → ${kann("nach")} von ${eigene.length} Klubs`);
  }

  const teuer = zeilen.filter((x) => x.hier).sort((a, b) => b.mw - a.mw).slice(0, 40);
  console.log(`Die 40 teuersten unserer Ligen: Mittel ${pct(summe(teuer.map((x) => x.nach)), summe(teuer.map((x) => x.vor)))}, ${teuer.filter((x) => x.lage.faktor >= 1.15).length} über +15 %, ${teuer.filter((x) => x.lage.faktor < 1).length} unter null`);

  // Sechs Beispiele aus unseren Ligen.
  const hier = zeilen.filter((x) => x.hier);
  const rang = new Map<string, number>();
  for (const t of alt.teams) {
    alt.rosters.filter((r) => r.teamId === t.teamId).map((r) => hier.find((x) => x.id === r.playerId)).filter((x) => x != null).sort((a, b) => b!.mw - a!.mw).forEach((x, i) => rang.set(x!.id, i + 1));
  }
  const mwSort = hier.map((x) => x.mw).sort((a, b) => a - b);
  const p90 = mwSort[Math.floor(mwSort.length * 0.9)]!;
  const punkt = (x: (typeof hier)[number], key: string) => x.lage.punkte.find((p) => p.key === key)?.wert ?? 0;
  const bank = (x: (typeof hier)[number]) => punkt(x, "einsaetze") < 0;
  const moral = new Map((alt.playerMoraleState ?? []).map((m) => [m.playerId, m.morale] as const));
  const stimmung = (id: string) => moral.get(id) ?? 50;
  const faelle: Array<[string, (typeof hier)[number] | undefined]> = [
    ["Star", hier.filter((x) => x.mw >= p90 && x.alter <= 30).sort((a, b) => b.mw - a.mw)[0]],
    ["Unersetzlicher starker Star", hier.filter((x) => x.mw >= p90).sort((a, b) => b.lage.faktor - a.lage.faktor)[0]],
    ["Alternder Star", hier.filter((x) => x.alter >= 33).sort((a, b) => b.mw - a.mw)[0]],
    ["Talent auf Kaderplatz 7 bis 10", hier.filter((x) => (rang.get(x.id) ?? 0) >= 7 && (rang.get(x.id) ?? 0) <= 10 && istAufstrebendesTalent(alt, x.p)).sort((a, b) => b.mw - a.mw)[0]],
    ["Unersetzlicher Spezialist", hier.filter((x) => x.mw < p90).sort((a, b) => punkt(b, "bedeutung") - punkt(a, "bedeutung") || punkt(b, "alternativen") - punkt(a, "alternativen"))[0]],
    ["Unzufriedener Bankspieler", hier.filter((x) => bank(x) && !istAufstrebendesTalent(alt, x.p)).sort((a, b) => stimmung(a.id) - stimmung(b.id) || b.mw - a.mw)[0]],
    ["Fertiger Ergänzungsspieler", hier.filter((x) => x.alter >= 29 && (rang.get(x.id) ?? 0) >= 9 && !istAufstrebendesTalent(alt, x.p)).sort((a, b) => a.lage.faktor - b.lage.faktor)[0]],
  ];
  console.log("\n| Fall | Spieler (Alter, Kaderplatz) | Forderung vorher | nachher | Änderung | Gründe |\n|---|---|---|---|---|---|");
  for (const [fall, x] of faelle) {
    if (!x) {
      console.log(`| ${fall} | keiner gefunden | | | | |`);
      continue;
    }
    console.log(`| ${fall} | ${x.p.name} (${x.alter}, ${rang.get(x.id)}., Moral ${moral.get(x.id)?.toFixed(0) ?? "?"}) | ${z(x.vor)} | ${z(x.nach)} | ${pct(x.nach, x.vor)} | ${lageSatz(x.lage, pronomen(x.p)) ?? "keine eigenen Gründe"} |`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
