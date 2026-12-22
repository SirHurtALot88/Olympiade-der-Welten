/**
 * RECHENMODELL WACHSTUM IM KADER (22.12.). Kein Saisonlauf, das Abbild wird nicht veraendert.
 *
 * Rechnet einzelne Kaderspieler Spieltag fuer Spieltag ueber die ECHTE Buchung (`berechneSpieltagsZuwachs`, `fuehreTagZusammen`, Kurve). Nur die Leistung ist eingesetzt, mit den in
 * Lauf 7 gemessenen Saisonwerten je Einsatzgruppe (Kader bis 29, Spielpunkte, gestreckt): viel +15,2 / -3,8, mittel +3,2 / -4,7, wenig +0,2 / -1,2. Start wie eine Wiedergeburt:
 * Alter 18, 60,5 % der Grundwerte der Datenbank, ohne Streckung, Obergrenze je Attribut 99. Zweiter Teil: die Anteile Talent / Training / Leistung im Mittel der Kader bis 29.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/modell-wachstum-kader-22-12.ts --save <id> [--modus mittel] [--anteile]
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { entwickleOhneKaderNeu } from "@/lib/schatten/welt-entwicklung-rechnung";
import { baueTrainingsZielKontext, bestimmeTrainingsZiel, berechneSpieltagsZuwachs } from "@/lib/training/spieltag-training";
import { fuehreTagZusammen } from "@/lib/training/entwicklung-tag";
import { kaderTrainingFaktor } from "@/lib/training/entwicklung-alter";
import { reinerSchnitt, WACHSTUMS_KURVE, WACHSTUMS_QUELLEN } from "@/lib/training/wachstums-kurve";
import type { GameState, Player } from "@/lib/data/olyDataTypes";

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
const STRECKUNG = 1.707;
const GRUPPEN = { viel: { quote: 0.9, plus: 15.2, minus: 3.8 }, mittel: { quote: 0.5, plus: 3.2, minus: 4.7 }, wenig: { quote: 0.1, plus: 0.2, minus: 1.2 } } as const;
type Werte = Record<string, number>;

const arg = (name: string, standard: string) => (process.argv.includes(name) ? (process.argv[process.argv.indexOf(name) + 1] ?? standard) : standard);
const save = createPersistenceService().getSaveById(arg("--save", ""));
if (!save) throw new Error("Spielstand nicht gefunden");
// Eichhilfe: ueberschreibt den Regler `hebung` der Foerderung (nur in diesem Prozess).
if (process.argv.includes("--foerderung")) WACHSTUMS_KURVE.foerderung.hebung = Number(arg("--foerderung", "1"));
const modus = arg("--modus", "mittel") as "leicht" | "mittel" | "hart";
const roh = save.gameState;
const grund = new Map((roh.playerBaselines ?? []).map((b) => [b.playerId, b.attributes as unknown as Werte] as const));
const stempel = { seasonId: roh.season.id, wechsel: [{ ab: null, format: "neu" as const }], ursprung: "neu" as const };
const basis: GameState = {
  ...roh,
  players: roh.players.map((p) => ({ ...p, seasonTrainingAccumulator: undefined, attributeSheetStats: { ...p.attributeSheetStats, ...grund.get(p.id) } as Player["attributeSheetStats"] })),
  playerPotential: (roh.playerPotential ?? []).map(({ hiddenAttributeCeiling: _d, ...r }) => r),
  seasonState: { ...roh.seasonState, attributSkalaAnker: null, wachstumsBremse: stempel },
};
const summe = (w: Werte) => Object.values(w).reduce((a, b) => a + b, 0);
const r = (x: number) => Math.round(x * 10) / 10;

function naechsteSaison(g: GameState): GameState {
  const n = Number(/\d+$/.exec(g.season.id)![0]) + 1;
  const id = g.season.id.replace(/\d+$/, String(n));
  return { ...g, season: { ...g.season, id, matchdayIds: (g.season.matchdayIds ?? []).map((m) => m.replace(g.season.id, id)) }, seasonState: { ...g.seasonState, seasonId: id, entwicklungsRegel: { ...g.seasonState.entwicklungsRegel!, seasonId: id } } };
}

/** Eine Saison im Kader: 20 Spieltage Buchung. */
function saison(g: GameState, id: string, gruppe: keyof typeof GRUPPEN): GameState {
  const { quote, plus, minus } = GRUPPEN[gruppe];
  let p = g.players.find((x) => x.id === id)!;
  const start = { ...(p.attributeSheetStats as unknown as Werte) };
  p = { ...p, seasonTrainingAccumulator: { seasonId: g.season.id, startAttribute: start, verlauf: [] } as never };
  const mit = (spieler: Player): GameState => ({ ...g, players: g.players.map((x) => (x.id === id ? spieler : x)) });
  const ziel = bestimmeTrainingsZiel(baueTrainingsZielKontext(mit(p)), p)!;
  const tage = 20;
  let gespielt = 0;
  for (let t = 0; t < tage; t += 1) {
    const tagId = g.season.matchdayIds?.[t] ?? `${g.season.id}-md-${t + 1}`;
    const spiel = mit(p);
    const z = berechneSpieltagsZuwachs({ gameState: spiel, player: p, ziel: ziel.ziel, quelle: ziel.quelle, modus, spieltagId: tagId })!;
    const spielt = Math.floor((t + 1) * quote) > gespielt;
    if (spielt) gespielt += 1;
    const fenster = kaderTrainingFaktor(alterVonSpieler(spiel, id) ?? 25) / 0.36;
    const netto = (((plus - minus) * WACHSTUMS_QUELLEN.leistung * fenster) / STRECKUNG) * (spielt ? 1 / (tage * quote) : 0);
    const l: Werte = {};
    for (const e of z.profil) l[e.attribute] = netto * e.anteil;
    const vorher = p.attributeSheetStats as unknown as Werte;
    const tag = fuehreTagZusammen({ vorher: vorher as never, deckel: z.deckel, t: z.zuwachs, a: z.abbau, l: l as never, saisonRest: z.saisonRest });
    const neu = { ...vorher };
    for (const a of ATTR) neu[a] = Math.max(1, Math.min(99, neu[a]! + ((tag.t as Werte)[a] ?? 0) + ((tag.p as Werte)[a] ?? 0) - ((tag.a as Werte)[a] ?? 0)));
    const akku = p.seasonTrainingAccumulator as never as { verlauf: unknown[] };
    p = { ...p, attributeSheetStats: neu as never, seasonTrainingAccumulator: { ...(p.seasonTrainingAccumulator as object), verlauf: [...akku.verlauf, { m: tagId, s: "t", z: tag.t, p: tag.p, a: tag.a, ...(spielt ? { y: { x: 1 } } : {}) }] } as never };
  }
  return mit(p);
}

/** Wiedergeborener mit 18 aus dem Spieler `id`; `kader` = im Team oder ohne. */
function neugeboren(id: string, kader: boolean): GameState {
  const n = Number(/\d+$/.exec(basis.season.id)![0]);
  const team = basis.rosters.find((e) => e.playerId === id) ?? basis.rosters[0]!;
  return {
    ...basis,
    players: basis.players.map((p) => (p.id === id ? { ...p, attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, grund.get(id)![a]! * 0.605])) as never } : p)),
    playerLifecycle: (basis.playerLifecycle ?? []).map((l) => (l.playerId === id ? { ...l, alterBasis: 18, basisSaison: n, entwicklung: "normal" as const, verlauf: "regel" as const, leben: 2, karriereEnde: 36, abbauStart: 32 } : l)),
    rosters: [...basis.rosters.filter((e) => e.playerId !== id), ...(kader ? [{ ...team, playerId: id }] : [])],
  };
}

function verlauf(id: string, gruppe: keyof typeof GRUPPEN | "ohne Team") {
  let g = neugeboren(id, gruppe !== "ohne Team");
  const weg: string[] = [];
  for (let alter = 18; alter <= 36; alter += 1) {
    if (alter % 2 === 0) weg.push(String(Math.round(reinerSchnitt(g.players.find((p) => p.id === id)!.attributeSheetStats as never)!)));
    g = gruppe === "ohne Team" ? entwickleOhneKaderNeu(g, new Set(g.players.filter((p) => p.id !== id).map((p) => p.id)), new Set()).gameState : saison(g, id, gruppe);
    g = naechsteSaison(g);
  }
  return weg.join(" | ");
}

const spieler: Array<[string, Player]> = [];
const tyrael = basis.players.find((p) => p.name === "Tyrael");
if (tyrael) spieler.push(["Tyrael", tyrael]);
for (const [name, ziel] of [["Mittlerer", 50], ["Schwacher", 35], ["25er", 25]] as const) {
  const p = basis.players.find((x) => grund.has(x.id) && Math.abs(reinerSchnitt(grund.get(x.id)! as never)! - ziel) < 0.7 && basis.rosters.some((e) => e.playerId === x.id) && (basis.playerLifecycle ?? []).some((l) => l.playerId === x.id));
  if (p) spieler.push([name, p]);
}
console.log(`Training ${modus}. Spieler | Einsatz | 18 | 20 | 22 | 24 | 26 | 28 | 30 | 32 | 34 | 36`);
for (const [name, p] of spieler) {
  const potenzial = basis.playerPotential?.find((x) => x.playerId === p.id)?.hiddenPotentialScore;
  for (const gruppe of ["viel", "mittel", "wenig", "ohne Team"] as const) console.log(`${name} (${Math.round(reinerSchnitt(grund.get(p.id)! as never)!)}, Potenzial ${potenzial}, ${p.name}) | ${gruppe} | ${verlauf(p.id, gruppe)}`);
}

if (process.argv.includes("--anteile")) {
  // Anteile am positiven Zuwachs, Kader bis 29 zu Saisonbeginn: Spielpunkte je Saison, ohne die Kurve.
  const g: GameState = { ...roh, players: roh.players.map((p) => ({ ...p, seasonTrainingAccumulator: undefined })) };
  const kontext = baueTrainingsZielKontext(g);
  const kader = new Set(g.rosters.map((e) => e.playerId));
  for (const [name, spiel] of [["ohne Regel", g], ["mit Regel", { ...g, seasonState: { ...g.seasonState, wachstumsBremse: stempel } } as GameState]] as const) {
    for (const m of ["leicht", "mittel", "hart"] as const) {
      let n = 0, talent = 0, training = 0;
      for (const p of spiel.players) {
        if (!kader.has(p.id) || (alterVonSpieler(spiel, p.id) ?? 99) > 29) continue;
        const z = bestimmeTrainingsZiel(kontext, p);
        const erg = z ? berechneSpieltagsZuwachs({ gameState: spiel, player: p, ziel: z.ziel, quelle: z.quelle, modus: m }) : null;
        if (!erg) continue;
        n += 1;
        // Die Kurve wirkt auf alle Quellen gleich und wird zum Vergleich der Anteile herausgerechnet.
        const f = erg.saisonRest?.nurVerteilen ? erg.saisonRest.faktor || 1 : 1;
        const zs = summe(erg.zuwachs as Werte) / f;
        talent += zs * erg.quellen.entfaltungAnteil;
        training += zs * (1 - erg.quellen.entfaltungAnteil);
      }
      const leistung = 6.7 * (name === "mit Regel" ? WACHSTUMS_QUELLEN.leistung : 1);
      const t = (talent * 20) / n, tr = (training * 20) / n, s = t + tr + leistung;
      console.log(`${name} | ${m} | Talent+Alter ${r(t)} (${Math.round((100 * t) / s)} %) | Training ${r(tr)} (${Math.round((100 * tr) / s)} %) | Leistung ${r(leistung)} (${Math.round((100 * leistung) / s)} %) | Summe ${r(s)} | Spieler ${n}`);
    }
  }
}
