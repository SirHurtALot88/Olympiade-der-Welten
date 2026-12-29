/**
 * ALTERS-WAGNIS IN ZAHLEN (28.12., Stempel `altersRisiko`): erwartete Verletzungen je Altersgruppe und Saison, gerechnet an einem fertigen Spielstand
 * (Einsaetze je Spieler aus der Saison, Risiko je Einsatz aus der Tabelle, Erschoepfung im Mittel). Nur lesen, nur auf einer KOPIE.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/entwicklung/alters-risiko-rechnung.ts
 */
import { alterVonSpieler, volkWerteFuer } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getCachedPlayerSeasonPerformanceMap } from "@/lib/foundation/player-season-performance";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { altersTrainingFaktor } from "@/lib/verletzung/alters-training-risiko";
import { GEFAHR_JE_EINSATZ, GEFAHR_STUFE_JE_DISZIPLIN } from "@/lib/verletzung/verletzungs-tabelle";

const repo = createSaveRepository();
const rows = repo.listSaves() as unknown as Array<{ saveId?: string; save_id?: string }>;
const gs = repo.getSaveById((rows[0]!.saveId ?? rows[0]!.save_id)!)!.gameState as GameState;
const stufen = Object.values(GEFAHR_STUFE_JE_DISZIPLIN);
const jeEinsatz = stufen.reduce((s, st) => s + GEFAHR_JE_EINSATZ[st], 0) / stufen.length;
const leistung = getCachedPlayerSeasonPerformanceMap(gs);
const kader = new Set(gs.rosters.map((r) => r.playerId));
const spieler = gs.players.filter((p) => kader.has(p.id));

console.log(`Mittleres Einsatzrisiko ${(jeEinsatz * 100).toFixed(1)} % je Einsatz`);
console.log("Alter\tSpieler\tEinsaetze\tVerletzungen leicht\tmittel\thart\tFaktor hart");
for (const [von, bis] of [[18, 32], [33, 34], [35, 36], [37, 45]] as const) {
  const gruppe = spieler.filter((p) => {
    const a = alterVonSpieler(gs, p.id);
    return a != null && a >= von && a <= bis;
  });
  const summe = { leicht: 0, mittel: 0, hart: 0 };
  let einsaetze = 0;
  let faktorHart = 0;
  for (const p of gruppe) {
    const n = leistung.get(p.id)?.appearances ?? 0;
    const alter = alterVonSpieler(gs, p.id)! - volkWerteFuer(gs, p.id).start;
    einsaetze += n;
    faktorHart += altersTrainingFaktor(alter, "hart");
    for (const m of ["leicht", "mittel", "hart"] as const) summe[m] += n * jeEinsatz * altersTrainingFaktor(alter, m);
  }
  const je = (x: number) => (gruppe.length ? (x / gruppe.length).toFixed(2) : "-");
  console.log([`${von}-${bis}`, gruppe.length, je(einsaetze), je(summe.leicht), je(summe.mittel), je(summe.hart), je(faktorHart)].join("\t"));
}
process.exit(0);
