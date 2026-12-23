import { describe, expect, it } from "vitest";

// KARRIERESEITE (22.12.): Archivfelder und Modell. Kern: Unbekanntes steht als `null` („–“), nie als 0; eine Auslandssaison
// erscheint mit Welt, Klub und ihren Werten; der Saisonwechsel verliert nichts.
import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { sichtZeilen } from "@/app/foundation/spielerprofil/karriere/sicht";
import { bestwert, spieltageHinter, summe } from "@/lib/foundation/spielerprofil-karriere-anzeige";
import { baueKarriereSeite } from "@/lib/foundation/spielerprofil-karriere-modell";
import type { KarriereDisziplin, KarriereZeile } from "@/lib/foundation/spielerprofil-karriere-typen";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { baueKarriereArchiv, spielBesteEintraege, uebernimmKarriereArchiv } from "@/lib/season/karriere-archiv";
import { verdichteSchnappschuss } from "@/lib/season/rueckblick-kompakt";

const KLUB = SCHATTEN_STAMM[0]!.id;

const eintrag = (matchdayId: string, rang: number, points: number) => ({
  seasonId: "season-3",
  matchdayId,
  playerId: "a",
  teamId: "T",
  disciplineId: "zeitfahren",
  points,
  rankInDiscipline: rang,
  finalPlayerScore: 100 - rang,
  isMvpCandidate: rang === 1,
  isTop10: rang <= 10,
});

const schnappschuss = (nr: number, extra: Partial<SeasonSnapshotRecord> = {}) =>
  ({
    snapshotId: `s${nr}`,
    seasonId: `season-${nr}`,
    seasonName: `Season ${nr}`,
    finalStandings: [{ teamId: "T", rank: 2, points: 10 }],
    teamSnapshots: [{ teamId: "T", rank: 2, points: 10 }],
    playerPerformances: [],
    playerDisciplinePerformances: [],
    matchdayResults: [],
    warnings: [],
    ...extra,
  }) as unknown as SeasonSnapshotRecord;

const zeileMitBreakdown = (laufbahn: Record<string, number> | undefined) => ({
  playerId: "a",
  playerName: "A",
  teamId: "T",
  teamName: "Team T",
  appearances: 6,
  totalContribution: 12,
  totalPoints: 12,
  top10Count: 3,
  mvpCount: 2,
  salary: 4,
  marketValue: 20,
  bestDisciplineId: "zeitfahren",
  bestDisciplineScore: 80,
  disciplineBreakdown: [{ disciplineId: "zeitfahren", disciplineName: "Zeitfahren", appearances: 6, totalContribution: 12, averageContribution: 2, averageFinalScore: 70, ...(laufbahn ? { laufbahn } : {}) }],
});

function stand(snapshots: SeasonSnapshotRecord[], extra: Record<string, unknown> = {}): GameState {
  return {
    season: { id: "season-3", name: "Season 3", currentMatchday: 2, matchdayIds: ["matchday-1", "matchday-2"] },
    matchdayState: { matchdayId: "matchday-2" },
    players: [{ id: "a", name: "A", marketValue: 30, injuryHistory: [] }],
    teams: [{ teamId: "T", name: "Team T", shortCode: "T" }],
    disciplines: [{ id: "zeitfahren", name: "Zeitfahren", category: "speed" }],
    rosters: [{ teamId: "T", playerId: "a", salary: 5, contractLength: 2 }],
    transferHistory: [],
    seasonState: { seasonId: "season-3", standings: { T: { rank: 4 } }, seasonSnapshots: snapshots, matchdayResults: [] },
    ...extra,
  } as unknown as GameState;
}

const LEDGER = [eintrag("matchday-1", 1, 4.5), eintrag("matchday-2", 7, 2)];

describe("Karriereseite: Modell", () => {
  const ausland = schnappschuss(1, { karriereArchiv: { version: 1, ausland: [["a", KLUB, 3, 12.5, 14, 2, 8]], ausfaelle: [["a", 4, 2, "Zerrung"]], bank: [], podeste: [], spielBeste: [] } });
  const alt = schnappschuss(2, { playerPerformances: [zeileMitBreakdown(undefined)] as never });
  const daten = baueKarriereSeite(stand([ausland, alt]), "a", { ledger: LEDGER as never })!;
  const [s1, s2, s3] = daten.zeilen;

  it("zeigt die Auslandssaison mit Welt, Klub und Werten; was es dort nicht gibt, bleibt unbekannt", () => {
    expect(s1).toMatchObject({ ort: "ausland", welt: "Aurelien", teamId: KLUB, liga: "L1", platz: 3, pp: 12.5, einsaetze: 14, gehalt: 2, marktwert: 8, verletzungen: 1, verpasst: 2 });
    expect(s1).toMatchObject({ gold: null, silber: null, ppRang: null, mvs: null, pow: null, karten: null });
    expect(daten.verletzungen[0]).toMatchObject({ saisonNr: 1, spieltag: 4, diagnose: "Zerrung", ausland: true });
  });

  it("alte Saison ohne Zähler: Gold und Top 10 aus der Saisonzeile, Silber, Bronze und Top 25 als „–“ statt 0", () => {
    expect(s2).toMatchObject({ ort: "liga", welt: "Olympiade", platz: 2, einsaetze: 6, pp: 12, gold: 2, silber: null, bronze: null, top10: 3, top25: null, top50: null });
    expect(s2!.spe).toBe(12);
    expect(s2!.pow).toBe(0);
    // Keine Verletzungswürfe und keine Karten dieser Saison gespeichert: unbekannt, nicht null Stück.
    expect(s2).toMatchObject({ verletzungen: null, verpasst: null, karten: null, awards: null });
  });

  it("laufende Saison: aus den gebuchten Zeilen, eine echte 0 ist eine 0", () => {
    expect(s3).toMatchObject({ laeuft: true, einsaetze: 2, pp: 6.5, gold: 1, silber: 0, bronze: 0, top10: 2, top25: 2, platz: 4, verletzungen: 0, verpasst: 0, awards: [] });
    expect(daten.tage).toEqual([
      { spieltag: 1, disziplinId: "zeitfahren", pp: 4.5, platz: 1, von: 1 },
      { spieltag: 2, disziplinId: "zeitfahren", pp: 2, platz: 7, von: 1 },
    ]);
    expect(daten.ersteSaison).toBe(false);
  });

  it("Saison ohne jeden Beleg: alles unbekannt", () => {
    const d = baueKarriereSeite(stand([ausland, schnappschuss(2)].slice(0, 1)), "a", { ledger: LEDGER as never })!;
    expect(d.zeilen[1]).toMatchObject({ saisonNr: 2, ort: "unbekannt", teamId: null, einsaetze: null, pp: null, gold: null, verletzungen: null });
  });

  it("Stärke wie oben im Profil, der echte Schnitt daneben; alte Saison aus dem Stand am Saisonende, sonst „–“", () => {
    const namen = ["power", "health", "determination", "stamina", "speed", "dexterity", "awareness", "intelligence", "will", "charisma", "spirit", "torment"];
    const alle = (w: number) => Object.fromEntries(namen.map((n) => [n, w]));
    const basisStand = stand([ausland, alt], {
      players: [{ id: "a", name: "A", marketValue: 30, injuryHistory: [], attributeSheetStats: alle(60) }],
      playerProgressionEvents: [{ eventId: "e", playerId: "a", seasonId: "season-2", timestamp: "1", progressionSnapshotAfter: { attributes: alle(50) } }],
    });
    (basisStand.seasonState as Record<string, unknown>).staerkeAnker = { median: 50, best: 75 };
    const d = baueKarriereSeite(basisStand, "a", { ledger: LEDGER as never })!;
    expect(d.zeilen.map((z) => [z.staerkeRoh, z.staerke])).toEqual([[null, null], [50, 60], [60, 76]]);
  });

  it("Kauf aus dem Ausland ohne genannten Abgeber zählt als Wechsel vom Auslandsklub", () => {
    const kauf = { id: "k", playerId: "a", seasonId: "season-2", matchdayId: "matchday-1", transferType: "buy", fromTeamId: null, toTeamId: "T", fee: 0 };
    const d = baueKarriereSeite(stand([ausland, alt], { transferHistory: [kauf] }), "a", { ledger: LEDGER as never })!;
    const wechsel = d.stationen.filter((s) => s.art === "wechsel");
    expect(wechsel).toHaveLength(1);
    expect(wechsel[0]).toMatchObject({ saisonNr: 2, titel: "Wechsel" });
    expect(wechsel[0]!.zusatz).toContain("→ Team T");
  });

  it("vor dem ersten Spieltag gibt es noch keinen MVS und keinen PP-Rang", () => {
    const ratings = new Map([["a", { mvs: 0, mvsRank: 1, ppsSeasonRank: 1 }]]);
    const d = baueKarriereSeite(stand([]), "a", { ledger: [], ratingsById: ratings as never })!;
    expect(d.zeilen.at(-1)).toMatchObject({ mvs: null, mvsRang: null, ppRang: null, einsaetze: 0, pp: 0 });
  });
});

describe("Karriereseite: Archiv am Saisonende", () => {
  const welt = (extra: Record<string, unknown> = {}) => ({
    schattenWelt: { letzterAbschluss: 2, teams: [{ id: KLUB, spieler: [{ p: "a", g: 2, e: 1 }] }], ...extra },
    rosters: [],
  });

  it("ohne Auslandswertung sind PP und Einsätze unbekannt, mit Wertung ist „nicht gespielt“ eine 0", () => {
    const ohne = baueKarriereArchiv({ gameState: stand([], welt()), seasonId: "season-3", ledger: [], mitEinsatz: new Set() });
    expect(ohne.ausland).toEqual([["a", KLUB, null, null, null, 2, 30, null]]);
    const mit = baueKarriereArchiv({
      gameState: stand([], welt({ wertung: { saison: 3, bisSpieltag: 0, spieler: [], tabelle: [], verletzungen: [] } })),
      seasonId: "season-3",
      ledger: [],
      mitEinsatz: new Set(),
    });
    expect(mit.ausland).toEqual([["a", KLUB, null, 0, 0, 2, 30, null]]);
  });

  it("nach dem Jahresabschluss der Welt wird nichts geraten, und ein Neubau behält den alten Stand", () => {
    const spaet = baueKarriereArchiv({ gameState: stand([], welt({ letzterAbschluss: 3 })), seasonId: "season-3", ledger: [], mitEinsatz: new Set() });
    expect(spaet.ausland).toEqual([]);
    const alt = { version: 1 as const, ausland: [["a", KLUB, 1, 5, 5, 1, 1] as [string, string, number, number, number, number, number]], ausfaelle: [], bank: [], podeste: [], spielBeste: [] };
    expect(uebernimmKarriereArchiv(alt, spaet)!.ausland).toEqual(alt.ausland);
  });

  it("Podeste und Bank; das Archiv übersteht das Verdichten alter Saisons", () => {
    const archiv = baueKarriereArchiv({ gameState: stand([]), seasonId: "season-3", ledger: [...LEDGER, eintrag("matchday-2", 3, 1)] as never, mitEinsatz: new Set() });
    expect(archiv.podeste).toEqual([["a", 1, "zeitfahren", 1], ["a", 2, "zeitfahren", 3]]);
    expect(archiv.bank).toEqual([["a", "T", 5, 30, null]]);
    expect(verdichteSchnappschuss(schnappschuss(2, { karriereArchiv: archiv })).karriereArchiv).toEqual(archiv);
  });
});

describe("Karriereseite: Spieler des Spiels", () => {
  const zeile = (playerId: string, teamId: string, points: number) => ({ playerId, teamId, points, matchdayResultId: "m1", disciplineId: "zeitfahren" });
  const duell = (teamId: string, opponentTeamId: string | null) => ({ teamId, opponentTeamId, matchdayResultId: "m1", disciplineId: "zeitfahren" });

  it("meiste PP je Duell, beide Teams zusammen; Gleichstand zählt für alle; ohne Gegner nichts", () => {
    const zeilen = [zeile("a", "T", 3), zeile("b", "U", 4), zeile("c", "V", 2), zeile("d", "W", 2), zeile("e", "X", 9)];
    const beste = spielBesteEintraege(zeilen, [duell("T", "U"), duell("U", "T"), duell("V", "W"), duell("W", "V"), duell("X", null)]);
    expect(beste.map((b) => b.playerId)).toEqual(["b", "c", "d"]);
  });
});

describe("Karriereseite: Summen und Bestwerte", () => {
  const z = (saisonNr: number, x: number | null, ort: KarriereZeile["ort"] = "liga", laeuft = false) => ({ saisonNr, gold: x, ort, laeuft }) as unknown as KarriereZeile;

  it("Unbekanntes zählt nicht als 0 und wird als Teilsumme markiert; im Ausland fehlt bei Plätzen nichts", () => {
    expect(summe([z(1, null), z(2, 3)], (r) => r.gold)).toEqual({ wert: 3, fehlt: 1 });
    expect(summe([z(1, null)], (r) => r.gold)).toEqual({ wert: null, fehlt: 1 });
    expect(summe([z(1, null), z(2, 0)], (r) => r.gold)).toEqual({ wert: null, fehlt: 1 });
    expect(summe([z(1, null, "ausland"), z(2, 3)], (r) => r.gold, true)).toEqual({ wert: 3, fehlt: 0 });
    expect(summe([z(1, null, "ausland"), z(2, 0)], (r) => r.gold, true)).toEqual({ wert: null, fehlt: 0 });
  });

  it("Bestwert: nur abgeschlossene Saisons, ab drei Zeilen, nie eine 0", () => {
    expect(bestwert([z(1, 2), z(2, 5), z(3, 9, "liga", true)], (r) => r.gold, 1)).toBe(5);
    expect(bestwert([z(1, 2), z(2, 5)], (r) => r.gold, 1)).toBeNull();
    expect(bestwert([z(1, 0), z(2, 0), z(3, 0)], (r) => r.gold, 1)).toBeNull();
  });

  it("Spieltage nur, wenn sie vollständig bekannt sind", () => {
    const d = { gold: 2, top10: 2, tage: [{ spieltag: 1, platz: 1 }, { spieltag: 4, platz: 1 }], tageBis: 3 } as unknown as KarriereDisziplin;
    expect(spieltageHinter(d, "gold")).toEqual([1, 4]);
    expect(spieltageHinter(d, "top10")).toEqual([]);
    expect(spieltageHinter({ ...d, gold: 3 }, "gold")).toEqual([]);
  });
});

describe("Karriereseite: Scouting-Spannen bei fremden Spielern", () => {
  const zeile = (saisonNr: number, laeuft: boolean) => ({ saisonNr, laeuft, staerke: 68, staerkeRoh: 60, marktwert: 30.1, gehalt: 5 }) as unknown as KarriereZeile;
  const spanne = { von: 58, bis: 78, exakt: false };

  it("zeigt die Spanne von heute, frühere Saisons bleiben leer und das Gehalt verdeckt", () => {
    const [frueher, heute] = sichtZeilen([zeile(1, false), zeile(2, true)], {
      staerkeVerdeckt: true,
      alterVerdeckt: false,
      gehaltVerdeckt: true,
      staerkeSpanne: spanne,
      marktwertSpanne: () => ({ von: 24.7, bis: 56.4, exakt: false }),
    });
    expect(heute).toMatchObject({ staerke: null, staerkeRoh: null, staerkeSpanne: spanne, gehalt: null, mwText: "24,7 bis 56,4 C" });
    expect(frueher).toMatchObject({ staerke: null, staerkeSpanne: null, gehalt: null });
  });
});
