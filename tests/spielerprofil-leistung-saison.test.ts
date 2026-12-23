import { describe, expect, it, vi } from "vitest";

// Reiter „Leistung“ (22.12.): das reine Saison-Modell. Ledger und Spielplan werden gesetzt; geprüft wird, was das Modell daraus macht.
const mocks = vi.hoisted(() => ({ ledger: [] as unknown[], plan: [] as unknown[] }));
vi.mock("@/lib/foundation/season-points-ledger", () => ({ buildSeasonPointsLedger: () => ({ pointEntries: mocks.ledger }) }));
vi.mock("@/lib/season/season-discipline-schedule", () => ({
  buildSeasonDisciplinePlayerCountMap: () => new Map([["spurt", 2], ["schach", 1]]),
  getSeasonDisciplineSchedule: () => mocks.plan,
}));
vi.mock("@/lib/season/league-split", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/season/league-split")>()),
  isLeagueSplitActive: () => false,
  getLeagueOf: () => "liga1",
}));
vi.mock("@/lib/training/trainings-vorlieben-sicht", () => ({
  nebelStufeFuer: (gs: { rosters: Array<{ teamId: string; playerId: string }> }, team: string, id: string) =>
    gs.rosters.some((r) => r.teamId === team && r.playerId === id) ? 2 : 0,
}));

import { baueSaisonLeistung } from "@/lib/foundation/spielerprofil-leistung-saison";
import { leseEinsatzWertTeile, packeEinsatzWertTeile } from "@/lib/resolve/einsatz-wert-teile";

const eintrag = (playerId: string, teamId: string, disciplineId: string, tag: number, points: number, rang: number, rangImTeam = 1) => ({
  performanceId: `${playerId}-${tag}`,
  matchdayId: `matchday-${tag}`,
  playerId,
  teamId,
  disciplineId,
  disciplineSide: disciplineId === "spurt" ? "d1" : "d2",
  points,
  baseValue: 60,
  finalPlayerScore: 70,
  rankInDiscipline: rang,
  rankInTeam: rangImTeam,
});

const spieler = (id: string, spurt: number, schach: number) => ({ id, name: id.toUpperCase(), className: "Rogue", disciplineRatings: { spurt, schach } });

function spielstand() {
  mocks.plan = [1, 2, 3, 4, 5].map((n) => ({
    matchdayIndex: n,
    matchdayId: `matchday-${n}`,
    discipline1: { disciplineId: "spurt" },
    discipline2: { disciplineId: "schach" },
  }));
  mocks.ledger = [
    eintrag("a", "T", "spurt", 1, 4, 1),
    eintrag("b", "T", "spurt", 1, 2, 3, 2),
    eintrag("c", "X", "spurt", 1, 3, 2),
    eintrag("b", "T", "schach", 2, 1, 2),
    eintrag("c", "X", "schach", 2, 2, 1),
    eintrag("a", "T", "schach", 4, 1, 2),
    eintrag("c", "X", "schach", 4, 3, 1),
  ];
  const ergebnis = (tag: number, disciplineId: string, teamId: string, teamPoints: number, opponentTeamId: string) => ({
    matchdayResultId: `r${tag}`,
    disciplineId,
    teamId,
    opponentTeamId,
    teamPoints,
    totalScore: 100 + teamPoints,
    resolutionSource: "arena",
  });
  return {
    season: { id: "season-1", currentMatchday: 5 },
    teams: [{ teamId: "T", name: "Eigene" }, { teamId: "X", name: "Fremde" }],
    players: [spieler("a", 80, 50), spieler("b", 70, 40), spieler("c", 75, 90), spieler("d", 20, 20)],
    rosters: [
      { playerId: "a", teamId: "T" },
      { playerId: "b", teamId: "T" },
      { playerId: "c", teamId: "X" },
      { playerId: "d", teamId: "T" },
    ],
    transferHistory: [],
    playerFormState: [
      { playerId: "a", lastSeasonId: "season-1", verlauf: [{ m: "matchday-1", f: 60, v: 50, e: 1 }, { m: "matchday-2", f: 58 }] },
    ],
    seasonState: {
      matchdayResults: [1, 2, 3, 4].map((n) => ({ id: `r${n}`, seasonId: "season-1", matchdayId: `matchday-${n}`, status: "preview_applied" })),
      disciplineResults: [1, 2, 3, 4].flatMap((n) => [
        ergebnis(n, "spurt", "T", 2, "X"),
        ergebnis(n, "schach", "T", 0, "X"),
        ergebnis(n, "spurt", "X", 0, "T"),
        ergebnis(n, "schach", "X", 2, "T"),
      ]),
      playerDisciplinePerformances: [
        // Einsatz an ST 1 mit den neuen Feldern, ST 4 ist ein „alter“ Einsatz ohne.
        { id: "a-1", baseValue: 60, erwartetePp: 2.5, wertTeile: { w: 90, f: 2, fv: 50, k: 20, kw: 10, kf: "green", kb: 1, c: 5 }, support: { gegeben: 2, bekommen: 1 } },
        { id: "b-1", baseValue: 60, erwartetePp: 3, wertTeile: { w: 60 } },
        { id: "a-4", baseValue: 60 },
      ],
      lineupDrafts: [
        { seasonId: "season-1", matchdayId: "matchday-5", teamId: "T", entries: [{ playerId: "a", disciplineId: "spurt", disciplineSide: "d1" }] },
      ],
      schedule: [1, 2, 3, 4, 5].map((n) => ({ matchdayId: `matchday-${n}`, homeTeamId: "T", awayTeamId: "X" })),
    },
  } as never;
}

const baue = (extra: Partial<Parameters<typeof baueSaisonLeistung>[0]> = {}) =>
  baueSaisonLeistung({
    gameState: spielstand(),
    playerId: "a",
    betrachterTeamId: "T",
    nebel: false,
    achseVon: (d) => (d === "spurt" ? "spe" : "men"),
    verletzungen: [{ seasonId: "season-1", matchdayId: "matchday-1", matchdaysMissed: 1, diagnose: "Zerrung", schwere: "leicht" }],
    ...extra,
  });

describe("Reiter Leistung: Saison-Modell", () => {
  it("zeigt jeden Spieltag mit Fehlgrund und die offenen Spieltage", () => {
    const m = baue();
    expect(m.zeilen.map((z) => z.art)).toEqual(["gespielt", "verletzt", "nicht_aufgestellt", "gespielt", "heute"]);
    expect(m.kopf.einsaetze).toEqual({ gespielt: 2, vonSpieltagen: 4, verletztGefehlt: [2], gesperrt: [], nichtAufgestellt: [3], offen: 1 });
    expect(m.zeilen[0]!.verletzung).toEqual({ diagnose: "Zerrung", schwere: "leicht", spieltage: 1 });
    expect(m.zeilen[4]).toMatchObject({ disziplinId: "spurt", aufgestellt: true, erwartetQuelle: null, erwartet: null });
    expect(m.zeilen[4]!.kaderRaenge).toEqual([{ disziplinId: "spurt", rang: 1, plaetze: 2 }, { disziplinId: "schach", rang: 1, plaetze: 1 }]);
  });

  it("liest gespeicherte Erwartung und Zerlegung; ältere Einsätze bleiben leer", () => {
    const m = baue();
    const [erster, vierter] = [m.zeilen[0]!, m.zeilen[3]!];
    expect(erster).toMatchObject({ pp: 4, erwartet: 2.5, delta: 1.5, medaille: "gold", platz: 1, platzNachPp: 1, feld: 3 });
    expect(erster.zerlegung).toMatchObject({ eignung: 60, form: 2, formVorher: 50, formkarte: 20, kapitaen: 5, rest: 3, wert: 90 });
    expect(erster.karte).toEqual({ wert: 10, farbe: "green", farbbonus: true });
    expect(erster.team).toMatchObject({ ergebnis: "S", bilanz: "2P", punkte: 2, anteilProzent: 60 });
    expect(erster.form).toMatchObject({ vorher: 50, nachher: 60, delta: 10 });
    expect(vierter).toMatchObject({ erwartet: null, delta: null, zerlegung: null, karte: null });
    expect(m.kopf.erwartung).toMatchObject({ erwartet: 2.5, gebucht: 4, delta: 1.5, darueber: 1, von: 1, ohneErwartung: 1 });
  });

  it("summiert Kopf, Stand nach dem Spieltag, Kader, Bereiche und Team mit/ohne", () => {
    const m = baue();
    expect(m.kopf.pp).toMatchObject({ summe: 5, rang: 2, rangVon: 4 });
    expect(m.kopf.medaillen).toMatchObject({ gold: 1, silber: 1, bronze: 0 });
    expect(m.kopf.spielerDesSpieltags.liste).toEqual([{ spieltag: 1, pp: 4, zweiter: { playerId: "c", name: "C", pp: 3 } }]);
    expect(m.zeilen[0]).toMatchObject({ ppGesamt: 4, ppRang: 1, platzImKader: 1 });
    expect(m.zeilen[3]).toMatchObject({ ppGesamt: 5, ppRang: 2, ppRangVorher: 2 });
    expect(m.kader.spieler.map((k) => [k.playerId, k.pp, k.delta])).toEqual([["a", 5, 1.5], ["b", 3, -1], ["d", 0, null]]);
    expect(m.kader.schnittPpJeEinsatz).toBe(2);
    expect(m.bereiche.find((b) => b.achse === "spe")).toMatchObject({ pp: 4, einsaetze: 1, rang: 1, rangVon: 3 });
    expect(m.mitOhne.mit).toMatchObject({ disziplinen: 2, zweiP: 1, n: 1, punkte: 2 });
    expect(m.mitOhne.ohne).toMatchObject({ disziplinen: 6, zweiP: 3, n: 3, punkte: 6 });
  });

  it("verrät unter Nebel nichts: keine Eignung, Erwartung, Zerlegung, Form oder Vorhersage", () => {
    const m = baue({ nebel: true, nebelBreite: 10, betrachterTeamId: "X" });
    for (const z of m.zeilen) {
      expect([z.eignung, z.erwartet, z.delta, z.zerlegung, z.form, z.kaderRaenge, z.team?.anteilProzent ?? null]).toEqual([null, null, null, null, null, null, null]);
    }
    expect(m.zeilen[0]!.eignungSpanne).toMatch(/\d+–\d+/);
    expect(m.zeilen[4]).toMatchObject({ disziplinId: null, aufgestellt: null });
    expect(m.kopf.erwartung).toBeNull();
    expect(m.kopf.hochrechnung).toBeNull();
    expect(m.kader.spieler.every((k) => k.delta === null)).toBe(true);
    expect([m.schnitt.eignung, m.schnitt.erwartet, m.schnitt.delta, m.schnitt.form]).toEqual([null, null, null, null]);
    // Öffentliches bleibt stehen.
    expect(m.kopf.pp.summe).toBe(5);
  });

  it("liest keine fremde Aufstellung offener Spieltage", () => {
    const m = baue({ betrachterTeamId: "X" });
    expect(m.zeilen[4]!.aufgestellt).toBeNull();
  });
});

describe("Zerlegung je Einsatz", () => {
  it("speichert kompakt und geht wieder auf: Eignung + Teile + Rest = Wert", () => {
    const gepackt = packeEinsatzWertTeile(
      { quelle: "arena", eignung: 80.34, wert: 97.02, form: 3.01, karte: 0, kapitaen: 0, verletzung: 0, rolle: 4.4 },
      { playerId: "a", basisDerZeile: 80.3, finalPlayerScore: 1, formVorher: 55, karten: { karten: [], disziplinFarbe: "green", jeSpieler: null } },
    );
    expect(gepackt).toEqual({ w: 97, f: 3, fv: 55, r: 4.4 });
    const gelesen = leseEinsatzWertTeile({ baseValue: 80.3, wertTeile: gepackt })!;
    expect(gelesen).toMatchObject({ eignung: 80.3, form: 3, rolle: 4.4, rest: 9.3, kartenwert: null });
    expect(leseEinsatzWertTeile({ baseValue: 80 })).toBeNull();
  });

  it("merkt Kartenwert, Farbe und Farbbonus; ohne Motor gilt der Zeilenwert", () => {
    const gepackt = packeEinsatzWertTeile(
      { quelle: "pps", eignung: 50, wert: 50, form: 0, karte: 12, kapitaen: 0, verletzung: -25, rolle: 0 },
      { playerId: "a", basisDerZeile: 50, finalPlayerScore: 37, formVorher: null, karten: { karten: [{ wert: 2, farbe: "red" }, { wert: 10, farbe: "green" }], disziplinFarbe: "green", jeSpieler: { a: { istTraeger: true } } } },
    );
    expect(gepackt).toEqual({ w: 37, k: 12, kw: 12, kf: "green", kb: 1, v: -25 });
  });
});
