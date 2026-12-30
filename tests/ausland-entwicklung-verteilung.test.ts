/**
 * WAECHTER (28.12., Chris: ein geschlossenes System ueber alle 200 Teams): DIESELBEN Spieler laufen einmal durch die Kader-Buchung je Spieltag (`berechneSpieltagsZuwachs`
 * plus Leistung) und einmal durch die Saisonrechnung des Auslands (`entwickleOhneKaderNeu`). Die Verteilung des Saison-Nettos muss gleich sein. Aendert jemand nur eine Seite
 * (Trainingsmenge, Sockel, Leistung, Alter, Potenzial, Abbau), wird dieser Test rot: dann die andere Seite nachziehen (`WACHSTUMS_FORMEL.trainingAuslandVerteilung`).
 */
import { describe, expect, it } from "vitest";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { entwickleOhneKaderNeu } from "@/lib/schatten/welt-entwicklung-rechnung";
import { berechneSpieltagsZuwachs } from "@/lib/training/spieltag-training";
import { altersZufall } from "@/lib/training/entwicklung-alter";
import { leistungFormelFuerTag } from "@/lib/training/wachstums-formel-tag";

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
const TAGE = 20;
const EINSAETZE = 11;
/** So waehlt die KI im Kader (5-Saisons-Lauf, bis 27 Jahre). */
const MODI = ["leicht", "leicht", "leicht", "leicht", "leicht", "hart", "hart", "hart", "hart", "mittel"] as const;
type Werte = Record<string, number>;

const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const ids = Array.from({ length: 400 }, (_, i) => `probe-${i}`);
const zahl = (id: string, sorte: string) => altersZufall(id, "waechter", sorte);

function welt(kader: boolean): GameState {
  const players = ids.map((id) => {
    const basis = 35 + 25 * zahl(id, "wert");
    return {
      id,
      name: id,
      rating: basis,
      marketValue: 10,
      salaryDemand: 1,
      className: "Kaempfer",
      attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, basis])),
      disciplineRatings: {},
      traitsPositive: [],
      traitsNegative: [],
      preferredDisciplineIds: [],
      subclasses: [],
      race: "Human",
      alignment: "neutral",
      gender: "m",
      fatigue: 0,
      form: 0,
      trainingMode: MODI[Math.floor(zahl(id, "modus") * MODI.length)],
    } as unknown as Player;
  });
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", totalMatchdays: TAGE, matchdayIds: Array.from({ length: TAGE }, (_, i) => `season-1-md-${i + 1}`) },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      standings: {},
      alterRegel: stempel,
      weltEntwicklung: stempel,
      entfaltungEinsatz: stempel,
      entwicklungsRegel: { seasonId: "season-1", regel: "neu8" },
      saisonZuwachsDeckel: stempel,
      wachstumsBremse: stempel,
      wachstumsFormel: stempel,
      kaderSymmetrie: stempel,
      auslandEntwicklung: stempel,
    },
    matchdayState: {},
    teams: [{ teamId: "T1" }],
    players,
    rosters: kader ? ids.map((playerId) => ({ id: `r-${playerId}`, teamId: "T1", playerId, contractLength: 2, salary: 1, upkeep: 1 })) : [],
    playerBaselines: ids.map((playerId) => ({ playerId, attributes: Object.fromEntries(ATTR.map((a) => [a, 60])) })),
    playerLifecycle: ids.map((playerId) => ({ playerId, alterBasis: 18 + Math.floor(20 * zahl(playerId, "alter")), basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 31, abbauTempo: 0.05, karriereEnde: 40, leben: 1 })),
    playerPotential: ids.map((playerId) => ({ playerId, potentialBand: "high", hiddenPotentialScore: 55 + 35 * zahl(playerId, "potenzial"), confidence: 1, source: "generated" })),
    schattenWelt: {
      version: 1,
      angelegtNach: 0,
      letzterAbschluss: 0,
      verlauf: [],
      teams: kader ? [] : [{ id: "AUR-1-01", k: "AUR", liga: 1, kasse: 0, spieler: ids.map((p) => ({ p, g: 1, e: 3 })) }],
      wertung: { version: 1, saison: 1, bisSpieltag: TAGE, tabelle: [], duelle: [], spieler: ids.map((id) => [id, 100 * zahl(id, "pps"), EINSAETZE, 9]) },
    },
    logs: [],
    disciplines: [],
    teamIdentities: [],
    contracts: [],
    disciplineSides: [],
  } as unknown as GameState;
}

const summe = (w: Partial<Werte>) => ATTR.reduce((s, a) => s + (w[a] ?? 0), 0);

/** Saison-Netto je Spieler im Kader: Spieltag fuer Spieltag gebucht wie im Spiel. */
function kaderNetto(): Map<string, number> {
  const gs = welt(true);
  const netto = new Map<string, number>();
  for (const start of gs.players) {
    let stand = { ...(start.attributeSheetStats as unknown as Werte) };
    for (let tag = 0; tag < TAGE; tag += 1) {
      const spieltagId = gs.season.matchdayIds[tag]!;
      const player = { ...start, attributeSheetStats: stand } as Player;
      const z = berechneSpieltagsZuwachs({ gameState: gs, player, ziel: { disziplinId: "fechten", weg: 0 } as never, quelle: "ki", spieltagId });
      expect(z).not.toBeNull();
      // Einsatz an 11 von 20 Spieltagen, Guete 1 (im Ausland dieselbe Funktion, im Mittel 1).
      const leistung = Math.floor(((tag + 1) * EINSAETZE) / TAGE) > Math.floor((tag * EINSAETZE) / TAGE) ? (leistungFormelFuerTag(gs, player, [], spieltagId)?.basis ?? 0) : 0;
      const naechster = { ...stand };
      for (const a of ATTR) naechster[a] = stand[a]! + ((z!.zuwachs as Werte)[a] ?? 0) + leistung / ATTR.length - ((z!.abbau as Werte)[a] ?? 0);
      stand = naechster;
    }
    netto.set(start.id, summe(stand) - summe(start.attributeSheetStats as unknown as Werte));
  }
  return netto;
}

function auslandNetto(): Map<string, number> {
  const gs = welt(false);
  const nach = entwickleOhneKaderNeu(gs, new Set(), new Set(ids)).gameState;
  return new Map(nach.players.map((p, i) => [p.id, summe(p.attributeSheetStats as unknown as Werte) - summe(gs.players[i]!.attributeSheetStats as unknown as Werte)]));
}

const quantil = (werte: number[], p: number) => [...werte].sort((a, b) => a - b)[Math.min(werte.length - 1, Math.floor(p * werte.length))]!;
const mittel = (werte: number[]) => werte.reduce((a, b) => a + b, 0) / werte.length;

describe("Entwicklung: dieselbe Verteilung im Kader und im Ausland", () => {
  const kader = kaderNetto();
  const ausland = auslandNetto();
  const alterVon = new Map(welt(false).playerLifecycle!.map((l) => [l.playerId, l.alterBasis]));
  const gruppe = (von: number, bis: number, netto: Map<string, number>) => ids.filter((id) => alterVon.get(id)! >= von && alterVon.get(id)! <= bis).map((id) => netto.get(id)!);

  // [Gruppe, von, bis, heutiger Abstand Ausland minus Kader (Schnitt, unteres Zehntel, oberes Zehntel)]. Die Probe hat keine Gebaeude, daher nicht exakt null.
  // Nach einer ABSICHTLICHEN Aenderung beider Seiten diese drei Zahlen neu eintragen.
  // 29.12. (Stempel `nachwuchsSchub`, gleich auf beiden Seiten): mitte oben 4,4 -> 7,7, weil die Potenzialbremse im Kader je Spieltag nachzieht, im Ausland nur einmal je Saison.
  // Ebenso alt unten 6,3 -> 0,8: das Gegenhalten (5/10/15 % des Altersabbaus) hilft dem Kader mehr als dem Ausland, dessen grosses Minus schon gedaempft ist.
  it.each([
    ["jung", 18, 23, 0.5, -2.4, 4.0],
    ["mitte", 24, 29, 1.8, -1.0, 7.7],
    ["alt", 30, 40, 1.5, 0.8, 0.1],
  ])("%s (%i bis %i): Schnitt, unteres und oberes Zehntel", (_, von, bis, schnitt, unten, oben) => {
    const k = gruppe(von, bis, kader);
    const a = gruppe(von, bis, ausland);
    expect(k.length).toBeGreaterThan(50);
    const pruefe = (ist: number, soll: number, spiel: number, name: string) => expect(Math.abs(ist - soll), `${name}: Abstand ${ist.toFixed(1)} statt ${soll}`).toBeLessThan(spiel);
    pruefe(mittel(a) - mittel(k), schnitt, 1.2, "Schnitt");
    pruefe(quantil(a, 0.1) - quantil(k, 0.1), unten, 2.5, "unteres Zehntel");
    pruefe(quantil(a, 0.9) - quantil(k, 0.9), oben, 2.5, "oberes Zehntel");
  });
});
