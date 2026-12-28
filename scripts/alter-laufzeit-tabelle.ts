/**
 * TABELLE ZU ALTER UND LAUFZEIT IM PREIS (28.12., `docs/regeln/forderung-aufschlag.md`): an einer KOPIE eines Spielstands, nur Lesen und Rechnen.
 *
 *   npx tsx scripts/alter-laufzeit-tabelle.ts --abbild /tmp/abbild.sqlite
 */
import { copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GameState, Player } from "@/lib/data/olyDataTypes";

const abbild = process.argv[process.argv.indexOf("--abbild") + 1]!;
const kopie = join(tmpdir(), "alterlaufzeit-arbeitskopie.sqlite");
for (const rest of ["-wal", "-shm"]) rmSync(kopie + rest, { force: true });
copyFileSync(abbild, kopie);
process.env.OLY_APP_SQLITE_PATH = kopie;
process.env.OLY_AUTO_EXPORT_SAVES = "0";
process.env.OLY_AUTO_EXPORT_PUSH = "0";

const summe = (x: number[]) => x.reduce((a, b) => a + b, 0);
const z = (x: number, n = 2) => x.toFixed(n);

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { alterVerlaufFuer, laufzeitFensterFuer } = await import("@/lib/contracts/laufzeit-forderung-spielstand");
  const { laufzeitForderungsFaktor } = await import("@/lib/contracts/laufzeit-forderung");
  const { laufzeitBand } = await import("@/lib/contracts/laufzeit-plan");
  const { normaleForderungNachKennung } = await import("@/lib/contracts/normale-forderung");
  const { alterVonSpieler } = await import("@/lib/alter/lebenslauf");
  const { gesamtwertAusAttributen } = await import("@/lib/training/entwicklung-alter");
  const { previewSeasonEndContracts } = await import("@/lib/contracts/contract-renewal-service");

  const persistence = createPersistenceService();
  const save = persistence.getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand im Abbild.");
  const alt = save.gameState as GameState;
  const stempel = { seasonId: alt.seasonState.seasonId ?? alt.season.id, ursprung: "neu" as const, wechsel: [{ ab: null, format: "neu" as const }] };
  const neu: GameState = { ...alt, seasonState: { ...alt.seasonState, alterLaufzeitRegel: stempel } };
  console.log(`Stand ${alt.season.id}, Größe des Stempels im Spielstand: ${JSON.stringify(stempel).length} Zeichen (sonst nichts Neues gespeichert)`);

  const spieler = new Map(alt.players.map((p) => [p.id, p] as const));
  const forderung = normaleForderungNachKennung(alt);
  const imKader = alt.rosters.map((r) => spieler.get(r.playerId)).filter((p): p is Player => Boolean(p));
  const ausland = (alt.schattenWelt?.teams ?? []).flatMap((t) => t.spieler.map((v) => spieler.get(v.p))).filter((p): p is Player => Boolean(p));

  // Gehalt je Stärke-Punkt: Steigung von ln(Forderung) über die Stärke (Eichung für ALTER_LAUFZEIT.gehaltJeStaerke).
  const punkte = [...imKader, ...ausland]
    .filter((p) => p.attributeSheetStats && forderung(p.id) > 0)
    .map((p) => [gesamtwertAusAttributen(p.attributeSheetStats as never), Math.log(forderung(p.id))] as const);
  const mx = summe(punkte.map((p) => p[0])) / punkte.length;
  const my = summe(punkte.map((p) => p[1])) / punkte.length;
  console.log(`Gehalt je Stärke-Punkt: ${z((100 * summe(punkte.map(([x, y]) => (x - mx) * (y - my)))) / summe(punkte.map(([x]) => (x - mx) ** 2)), 1)} % (${punkte.length} Spieler)`);

  // Forderung beim üblichen Vertrag (Wunschlaufzeit; wer nachlässt höchstens 2) vorher und nachher.
  const gruppen: Array<[string, number, number]> = [["bis 23", 0, 23], ["24–27", 24, 27], ["28–30", 28, 30], ["31–33", 31, 33], ["ab 34", 34, 99]];
  for (const [welt, liste] of [["Liga", imKader], ["Ausland", ausland]] as const) {
    console.log(`\n${welt}\n| Alter | Spieler | Faktor 2 J. | Faktor 4 J. | KI-Wunsch vorher → nachher (Saisons) | Forderungssumme |\n|---|---|---|---|---|---|`);
    let vorherWelt = 0;
    let nachherWelt = 0;
    const rang = new Map([...liste].sort((a, b) => forderung(b.id) - forderung(a.id)).map((p, i) => [p.id, i / liste.length] as const));
    for (const [label, von, bis] of gruppen) {
      const g = liste.filter((p) => { const a = alterVonSpieler(alt, p.id); return a != null && a >= von && a <= bis; });
      let v = 0, n = 0, f2 = 0, f4 = 0, bandAlt = 0, bandNeu = 0;
      for (const p of g) {
        const fa = laufzeitFensterFuer(alt, p);
        const fn = laufzeitFensterFuer(neu, p);
        const verlauf = alterVerlaufFuer(neu, p);
        f2 += verlauf?.preis[1] ?? 1;
        f4 += verlauf?.preis[3] ?? 1;
        v += forderung(p.id) * laufzeitForderungsFaktor(fa, fa?.wunsch ?? 1);
        n += forderung(p.id) * laufzeitForderungsFaktor(fn, fn?.wunsch ?? 1);
        const eingabe = { alter: alterVonSpieler(alt, p.id), rang: rang.get(p.id)! < 0.45 ? 3 : 10 };
        bandAlt += laufzeitBand(eingabe).ziel;
        bandNeu += laufzeitBand({ ...eingabe, laesstNach: verlauf?.laesstNach }).ziel;
      }
      vorherWelt += v;
      nachherWelt += n;
      console.log(`| ${label} | ${g.length} | ${z(f2 / g.length)} | ${z(f4 / g.length)} | ${z(bandAlt / g.length, 1)} → ${z(bandNeu / g.length, 1)} | ${z(v, 0)} → ${z(n, 0)} (${z((n / v - 1) * 100, 1)} %) |`);
    }
    console.log(`${welt} gesamt: ${z(vorherWelt, 0)} → ${z(nachherWelt, 0)} (${z((nachherWelt / vorherWelt - 1) * 100, 1)} %)`);
  }

  for (const [name, stand] of [["vorher", alt], ["nachher", neu]] as const) {
    const start = performance.now();
    const vorschau = previewSeasonEndContracts({ ...save, gameState: stand } as never);
    const zeilen = (vorschau as unknown as { rows?: Array<{ recommendedAction: string; recommendedLength: number; playerId: string }> }).rows ?? [];
    const aus = zeilen.filter((r) => r.recommendedAction !== "no_action");
    const je = new Map<string, number[]>();
    for (const r of aus) {
      const a = alterVonSpieler(stand, r.playerId) ?? 0;
      const label = gruppen.find(([, von, bis]) => a >= von && a <= bis)?.[0] ?? "?";
      je.set(label, [...(je.get(label) ?? []), r.recommendedLength]);
    }
    console.log(`\nVerlängerungsrunde ${name}: ${z(performance.now() - start, 0)} ms, ${aus.length} auslaufende; Laufzeit je Alter: ${gruppen.map(([l]) => `${l}: ${je.get(l)?.length ? z(summe(je.get(l)!) / je.get(l)!.length, 1) : "–"} (${je.get(l)?.length ?? 0})`).join(", ")}`);
  }
  const enden = new Map<number, number>();
  for (const r of alt.rosters) enden.set(r.contractLength ?? 0, (enden.get(r.contractLength ?? 0) ?? 0) + 1);
  console.log(`\nRestlaufzeiten im Stand: ${[...enden].sort((a, b) => a[0] - b[0]).map(([l, n]) => `${l}: ${n}`).join(", ")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
