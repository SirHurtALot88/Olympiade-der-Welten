/**
 * ABSTEIGER NACHRECHNEN (29.12.): EIN Jahresabschluss im Speicher mit eingeschaltetem Auf-/Abstieg, dann je Absteiger Gehalt, Plan-Einnahmen der
 * 2. Liga, Kasse und wie viele Saisons die Kasse die Luecke traegt. Schreibt nie. Aufruf auf eine KOPIE:
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-absteiger.ts
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { auslandsPlanEinnahmen } from "@/lib/schatten/auslands-angebote";
import { VERWALTUNG } from "@/lib/schatten/schatten-parameter";
import { auslandsAufAbVon, schattenSaisonende } from "@/lib/schatten/schatten-spielstand";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

const p = createPersistenceService();
const save = p.listSaves().map((s) => p.getSaveById(s.saveId)!).filter((s) => s.gameState.schattenWelt)[0];
if (!save) throw new Error("kein Spielstand mit Auslandswelt");
const roh = save.gameState;
const gs = { ...roh, seasonState: { ...roh.seasonState, auslandAufAbstieg: { seasonId: roh.season.id, wechsel: [{ ab: null, format: "neu" as const }], ursprung: "neu" as const } } };
const saison = parseSeasonNumber(gs.season.id);
const welt = gs.schattenWelt!;
console.log(`Stand ${gs.season.id}, letzter Abschluss ${welt.letzterAbschluss}, Wertung Saison ${welt.wertung?.saison}`);
const aufAb = auslandsAufAbVon(gs, welt, saison);
if (!aufAb || welt.letzterAbschluss >= saison) throw new Error("Stand liegt nicht vor dem Jahresabschluss");
const planAlt = auslandsPlanEinnahmen(gs);
const nach = schattenSaisonende(gs);
const planNeu = auslandsPlanEinnahmen(nach);
const summe = (w: typeof welt, id: string) => w.teams.find((t) => t.id === id)!.spieler.reduce((a, v) => a + v.g, 0);
const r = (x: number) => Math.round(x);
const jeGebiet = new Map<string, number[]>();
console.log("Klub | Gehalt alt | Gehalt neu | Plan alt | Plan 2. Liga | Kasse nach Abschluss | Luecke je Saison | Saisons | Kader");
for (const id of aufAb.ab) {
  const t = nach.schattenWelt!.teams.find((x) => x.id === id)!;
  const plan = planNeu.get(id)!;
  const luecke = summe(nach.schattenWelt!, id) + VERWALTUNG * plan - plan;
  const saisons = luecke <= 0 ? Infinity : Math.max(0, t.kasse) / luecke;
  jeGebiet.set(t.k, [...(jeGebiet.get(t.k) ?? []), saisons]);
  console.log(`${id} | ${r(summe(welt, id))} | ${r(summe(nach.schattenWelt!, id))} | ${r(planAlt.get(id)!)} | ${r(plan)} | ${r(t.kasse)} | ${r(luecke)} | ${saisons === Infinity ? "immer" : saisons.toFixed(1)} | ${t.spieler.length}`);
}
for (const [k, s] of jeGebiet) console.log(`${k}: ${s.length} Absteiger, traegt dauerhaft ${s.filter((x) => x === Infinity).length}, unter 1 Saison ${s.filter((x) => x < 1).length}, kleinster Wert ${Math.min(...s).toFixed(1)}`);
for (const id of aufAb.auf) {
  const t = nach.schattenWelt!.teams.find((x) => x.id === id)!;
  console.log(`Aufsteiger ${id}: Gehalt ${r(summe(welt, id))} -> ${r(summe(nach.schattenWelt!, id))}, Plan ${r(planAlt.get(id)!)} -> ${r(planNeu.get(id)!)}, Kasse ${r(t.kasse)}, Kader ${t.spieler.length}`);
}
const imMinus = (w: typeof welt) => w.teams.filter((t) => t.kasse < 0).length;
console.log(`Klubs im Minus vorher ${imMinus(welt)}, nachher ${imMinus(nach.schattenWelt!)}`);
