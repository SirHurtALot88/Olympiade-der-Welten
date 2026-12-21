/**
 * Probe der Entwicklung ohne Kader am Abbild (21.12.2026, Stempel `weltEntwicklung`).
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-welt-entwicklung.ts [--regel=alt|neu] [--stufe=neu7|neu8] [--saisons=3]
 * Legt die Welt wie beim Spielstart an und rechnet N Saisonenden der Spieler ohne Kader (`entwickleNichtGefuehrteSpieler`); unsere Teams entwickeln sich in der Probe nicht mit.
 * Ausgabe je Saisonende und Ort (Ausland, Pool): Anteil mit Veraenderung, Ø Aenderung des Gesamtwerts, Ø Aenderung nach Alter (jung/mittel/alt). Nur Lesen.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { entwickleNichtGefuehrteSpieler, legeSchattenWeltBeiStart, schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { alterVonSpieler, ergaenzeLebenslaeufe } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";

const args = process.argv.slice(2);
const opt = (name: string, vorgabe: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? vorgabe;
const regel = opt("regel", "neu");
const saisons = Number(opt("saisons", "3"));
const stufe = opt("stufe", "neu7");

const p = createPersistenceService();
const liste = p.listSaves();
let gs: GameState = p.getSaveById(liste.find((s) => s.name === "CF new")?.saveId ?? liste[0]!.saveId)!.gameState;
if (gs.scenarioMeta?.gameMode !== "battle") gs = { ...gs, scenarioMeta: { ...(gs.scenarioMeta as object), gameMode: "battle" } as GameState["scenarioMeta"] };
const st = (format: string) => ({ seasonId: gs.season.id, wechsel: [{ ab: null, format }] });
gs = { ...gs, seasonState: { ...(gs.seasonState as object), matchdayResults: [], schattenWelt: st("neu"), weltEntwicklung: st(regel), alterRegel: st("neu"), entfaltungEinsatz: st("neu"), entwicklungsRegel: { seasonId: gs.season.id, regel: stufe } } as unknown as GameState["seasonState"] };
gs = ergaenzeLebenslaeufe("probe", gs);
gs = legeSchattenWeltBeiStart(gs);

const stat = (pl: GameState["players"][number]) => gesamtwertAusAttributen(pl.attributeSheetStats as never);
for (let s = 1; s <= saisons; s++) {
  const ros = new Set(gs.rosters.map((r) => r.playerId));
  const ausland = schattenSpielerIds(gs);
  const vorher = new Map(gs.players.map((x) => [x.id, x] as const));
  const e = entwickleNichtGefuehrteSpieler(gs);
  const zeilen: Record<string, { n: number; ver: number; sum: number; jung: number[]; mittel: number[]; alt: number[] }> = {};
  for (const pl of e.gameState.players) {
    if (ros.has(pl.id)) continue;
    const alt = vorher.get(pl.id)!;
    const ort = ausland.has(pl.id) ? "Ausland" : "Pool";
    const z = (zeilen[ort] ??= { n: 0, ver: 0, sum: 0, jung: [], mittel: [], alt: [] });
    const d = stat(pl) - stat(alt);
    z.n++;
    if (Math.abs(d) > 0.005) z.ver++;
    z.sum += d;
    const a = alterVonSpieler(gs as never, pl.id) ?? 27;
    (a <= 23 ? z.jung : a <= 29 ? z.mittel : z.alt).push(d);
  }
  const m = (l: number[]) => (l.length ? (l.reduce((x, y) => x + y, 0) / l.length).toFixed(2) : "-");
  console.log(`\n== Saisonende ${s} (Regel ${regel}), entwickelt ${e.ids.length}`);
  for (const [ort, z] of Object.entries(zeilen)) {
    console.log(`${ort.padEnd(8)} n ${String(z.n).padStart(5)}  veraendert ${((z.ver / z.n) * 100).toFixed(0).padStart(3)} %  Ø Gesamtwert ${(z.sum / z.n).toFixed(2).padStart(6)}  jung(${z.jung.length}) ${m(z.jung)}  mittel(${z.mittel.length}) ${m(z.mittel)}  alt(${z.alt.length}) ${m(z.alt)}`);
  }
  // naechste Saison: Alter +1 wird vom Spielstand nicht mitgefuehrt; die Probe zeigt deshalb vor allem den ersten Schritt.
  gs = e.gameState;
}
