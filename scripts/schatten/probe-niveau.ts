/**
 * Probe der Auslandsstaerke je Kontinent am Abbild (20.12.2026, Stempel `auslandNiveau`).
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-niveau.ts [saisons=3] [--niveau=alt|neu] [--bremse=alt|neu] [--gehalt=alt|neu] [--geld=alt|neu] [--tv=AUR,SOL,BRU,VES] [--buchung=alt|neu]
 * --geld=neu: Stempel `auslandGeld` (festes TV-Geld je Kontinent, Sponsoren/Fans gleich, Gehaltsrahmen = feste Einnahmen) samt `ligageld` = wertung (Voraussetzung).
 * Vorher/nachher: einmal mit --niveau=alt, einmal mit --niveau=neu (gleicher Start, gleiche Saat).
 * Legt die Welt wie beim Spielstart an (nach dem Startdraft) und rechnet danach so viele Jahresabschluesse (Entwicklung der Spieler ohne Kader
 * ist dabei, unsere Teams entwickeln sich nicht mit). Nur Lesen, es wird nichts gespeichert.
 * Ausgabe: Top-6-Marktwert Schnitt je Kontinent (Liga 1, Liga 2, alle Klubs) gegen unsere Teams (alle, obere Haelfte), Kader, Kasse, Anteil an den Top 100 und 300.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { finalizeSeasonEndProgressionLeagueEconomy } from "@/lib/progression/season-end-xp-apply-service";
import { entwickleNichtGefuehrteSpieler, legeSchattenWeltBeiStart, schattenSaisonende, schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { AUSLAND_TV_VIELFACHES } from "@/lib/schatten/schatten-parameter";
import type { GameState } from "@/lib/data/olyDataTypes";

const args = process.argv.slice(2);
const saisons = Number(args.find((a) => /^\d+$/.test(a)) ?? 3);
const opt = (name: string, vorgabe: string): string => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? vorgabe;
const niveau = opt("niveau", "alt");
const bremse = opt("bremse", "neu");
const gehalt = opt("gehalt", "alt");
const geld = opt("geld", "alt");
// --tv=1.45,1.22,0.88,0.55 ueberschreibt die TV-Vielfachen (AUR,SOL,BRU,VES) fuer die Eichung
const tv = opt("tv", "");
if (tv) {
  const [a, b, c, d] = tv.split(",").map(Number);
  Object.assign(AUSLAND_TV_VIELFACHES, { AUR: a, SOL: b, BRU: c, VES: d });
}

const p = createPersistenceService();
const liste = p.listSaves();
let gs: GameState = p.getSaveById(liste.find((s) => s.name === "CF new")?.saveId ?? liste[0]!.saveId)!.gameState;
if (gs.scenarioMeta?.gameMode !== "battle") gs = { ...gs, scenarioMeta: { ...(gs.scenarioMeta as object), gameMode: "battle" } as GameState["scenarioMeta"] };
const seasonState = gs.seasonState as unknown as Record<string, unknown>;
const stempel = (format: string) => ({ seasonId: gs.season.id, wechsel: [{ ab: null, format }] });
gs = { ...gs, seasonState: { ...seasonState, matchdayResults: [], schattenWelt: stempel("neu"), schattenBremse: stempel(bremse), auslandNiveau: stempel(niveau), auslandGehaltWelt: { ...stempel(gehalt), ursprung: "neu" }, ...(geld === "neu" || opt("buchung", "alt") === "neu" ? { auslandBuchung: stempel("neu") } : {}), ...(geld === "neu" ? { ligageld: { ...stempel("wertung"), ursprung: "neu" }, auslandGeld: { ...stempel("neu"), ursprung: "neu" } } : {}) } as unknown as GameState["seasonState"] };

const ZEIT0 = Date.now();
gs = legeSchattenWeltBeiStart(gs);
if (!gs.schattenWelt) throw new Error("keine Welt angelegt");

const KONTINENTE_LISTE = ["AUR", "SOL", "BRU", "VES"] as const;
function mittel(a: number[]): number {
  return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
}

function bericht(titel: string): void {
  const welt = gs.schattenWelt!;
  const mw = new Map(gs.players.map((x) => [x.id, x.marketValue] as const));
  const top6 = (ids: string[]) => ids.map((i) => mw.get(i) ?? 0).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0);
  const jeTeam = new Map<string, string[]>();
  for (const r of gs.rosters) jeTeam.set(r.teamId, [...(jeTeam.get(r.teamId) ?? []), r.playerId]);
  const unsere = [...jeTeam.values()].map(top6).sort((a, b) => b - a);
  const unsere20 = mittel(unsere.slice(0, Math.ceil(unsere.length / 2)));
  const unsereAlle = mittel(unsere);
  const ros = new Set(gs.rosters.map((r) => r.playerId));
  const sch = schattenSpielerIds(gs);
  const frei = gs.players.filter((x) => !ros.has(x.id) && !sch.has(x.id));
  console.log(`\n== ${titel}  (unsere Top-6 Ø ${unsereAlle.toFixed(0)}, obere Haelfte ${unsere20.toFixed(0)}, bester ${unsere[0]!.toFixed(0)}; frei ${frei.length}, Ø-MW frei ${mittel(frei.map((x) => x.marketValue)).toFixed(1)})`);
  console.log("Kont  L1-Top6 L2-Top6 alle-Top6 | Verh. L1/obere20  alle/Ø40 | Kader  Kasse  Minus | Top100 Top300");
  const alle = gs.players.map((x) => ({ id: x.id, mw: x.marketValue })).sort((a, b) => b.mw - a.mw);
  const ort = new Map<string, string>();
  for (const id of ros) ort.set(id, "OLY");
  for (const t of welt.teams) for (const v of t.spieler) ort.set(v.p, t.k);
  const anteil = (n: number, k: string) => alle.slice(0, n).filter((x) => ort.get(x.id) === k).length;
  for (const k of ["AUR", "SOL", "BRU", "VES"] as const) {
    const ts = welt.teams.filter((t) => t.k === k);
    const l1 = ts.filter((t) => t.liga === 1).map((t) => top6(t.spieler.map((v) => v.p)));
    const l2 = ts.filter((t) => t.liga === 2).map((t) => top6(t.spieler.map((v) => v.p)));
    const alleT = [...l1, ...l2];
    console.log(
      `${k}   ${mittel(l1).toFixed(0).padStart(7)} ${mittel(l2).toFixed(0).padStart(7)} ${mittel(alleT).toFixed(0).padStart(9)} | ${(mittel(l1) / unsere20).toFixed(2).padStart(15)} ${(mittel(alleT) / unsereAlle).toFixed(2).padStart(9)} | ${mittel(ts.map((t) => t.spieler.length)).toFixed(1).padStart(5)} ${mittel(ts.map((t) => t.kasse)).toFixed(0).padStart(6)} ${String(ts.filter((t) => t.kasse < 0).length).padStart(5)} | ${String(anteil(100, k)).padStart(6)} ${String(anteil(300, k)).padStart(6)}`,
    );
  }
  const ohneKlub = (n: number) => alle.slice(0, n).filter((x) => !ort.has(x.id)).length;
  console.log(`Top-Stars ohne Klub: Top 20 ${ohneKlub(20)}, Top 50 ${ohneKlub(50)}, Top 100 ${ohneKlub(100)}`);
  const freiMw = frei.map((x) => x.marketValue).sort((a, b) => a - b);
  console.log(`Freie: MW<=12 ${freiMw.filter((v) => v <= 12).length}, <=15 ${freiMw.filter((v) => v <= 15).length}, <=20 ${freiMw.filter((v) => v <= 20).length}, Median ${freiMw[Math.floor(freiMw.length / 2)]?.toFixed(0)}; Kader <10: ${welt.teams.filter((t) => t.spieler.length < 10).length} von ${welt.teams.length} (BRU/VES ${welt.teams.filter((t) => t.spieler.length < 10 && (t.k === "BRU" || t.k === "VES")).length})`);
  const beste = (x: GameState["players"][number]) => Math.max(0, ...Object.values((x.currentDisciplineValues ?? x.disciplineRatings ?? {}) as Record<string, number>).filter((v) => typeof v === "number"));
  console.log(`Freie nach Eignung (beste Disziplin): 70+ ${frei.filter((x) => beste(x) >= 70).length}, 75+ ${frei.filter((x) => beste(x) >= 75).length}, 80+ ${frei.filter((x) => beste(x) >= 80).length}; frei MW 40+ ${frei.filter((x) => x.marketValue >= 40).length}`);
  const kasseJe = KONTINENTE_LISTE.map((k) => `${k} ${mittel(welt.teams.filter((t) => t.k === k).map((t) => t.kasse)).toFixed(0)}`).join("  ");
  const gehaltJe = KONTINENTE_LISTE.map((k) => {
    const ts = welt.teams.filter((t) => t.k === k && t.liga === 1);
    const g = mittel(ts.map((t) => t.spieler.reduce((a, v) => a + v.g, 0)));
    const m = mittel(ts.flatMap((t) => t.spieler.map((v) => mw.get(v.p) ?? 0)));
    return `${k} Ø Gehalt L1 ${g.toFixed(0)} (Ø MW/Spieler ${m.toFixed(0)})`;
  }).join("  ");
  console.log(gehaltJe);
  const gesamtKasse = welt.teams.reduce((a, t) => a + t.kasse, 0);
  const gesamtMinus = welt.teams.filter((t) => t.kasse < 0).length;
  const zeilen = (welt.verlauf ?? []).filter((z) => z.saison === Math.max(...(welt.verlauf ?? []).map((v) => v.saison)));
  console.log(`Kasse Ø je Klub: ${kasseJe} | Summe ${gesamtKasse.toFixed(0)} (${gesamtMinus} im Minus)${zeilen.length ? " | Gehaltsquote " + zeilen.map((z) => `${z.k} ${(z.gehaltsquote * 100).toFixed(0)}%`).join(" ") : ""}`);
  console.log(`OLY   ${unsere20.toFixed(0).padStart(7)} (obere Haelfte) ${unsereAlle.toFixed(0).padStart(24)} (alle) | Top100 ${anteil(100, "OLY")} Top300 ${anteil(300, "OLY")} | frei Top100 ${alle.slice(0, 100).filter((x) => !ort.has(x.id)).length}`);
}

if (geld === "neu" && !gs.schattenWelt.ligageld) throw new Error("Welt rechnet kein Ligageld (Stempel `ligageld`/Sponsor-Topf im Abbild nicht aktiv): --geld=neu waere wirkungslos");
bericht(`Start (Welt nach dem Draft), niveau=${niveau}, bremse=${bremse}, gehalt=${gehalt}, geld=${geld}`);
for (let i = 0; i < saisons; i += 1) {
  const ent = entwickleNichtGefuehrteSpieler(gs);
  const fin = finalizeSeasonEndProgressionLeagueEconomy({ gameState: ent.gameState, seasonId: gs.season.id, progressedPlayerIds: ent.ids, disciplineBaselinesBefore: ent.vorher });
  gs = schattenSaisonende(fin);
  const nr = Number(gs.season.id.match(/(\d+)$/)?.[1] ?? 1) + 1;
  gs = { ...gs, season: { ...gs.season, id: `season-${nr}` } as GameState["season"] };
  bericht(`Nach Jahresabschluss ${i + 1}`);
}
console.log(`\nLaufzeit ${((Date.now() - ZEIT0) / 1000).toFixed(1)} s`);
