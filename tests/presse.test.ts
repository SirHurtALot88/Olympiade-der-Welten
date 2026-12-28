/**
 * PRESSE P1 „Er packt aus“ (Menschen-Teil "presse"): Auslöser nur aus geplatzten Gesprächen, Hitze, Fans, Ansehen, Abkühlen,
 * Brief mit vier Antworten, Deckel je Spieltag und das Nachrüsten.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { markenVorDerWahl } from "@/lib/ereignisse/vor-der-wahl";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { antworteAufPresse, duellAusgang, kuehleAlle, presseAnsehenPlaetze, presseGeschichten, type PresseGeschichte } from "@/lib/morale/presse-kern";
import { menschenPresse } from "@/lib/season/menschen/presse";
import { presseFakt } from "@/lib/morale/presse-fakt";
import { presseSaetze } from "@/lib/zeitung/presse-saetze";
import { MENSCHEN_NACHRUESTBAR, MENSCHEN_TEILE, ruesteMenschenTeileNach, stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const ALLE_TEILE = ["versprechen", "moral-verhalten", "gespraech-zwei", "presse"];
const slot = (disciplineId: string, playerCount: number) => ({ disciplineId, displayName: disciplineId, playerCount });

/** `teams` Klubs mit je fünf Spielern, p1 laut. `siege`: Klubs, die den Spieltag 6 gewonnen haben. */
function spielstand(teams = 1, teile = ALLE_TEILE): GameState {
  const namen = Array.from({ length: teams }, (_, i) => (i ? `T${i}` : "M"));
  const spieler = namen.flatMap((t) => ["p1", "p2", "p3", "p4", "p5"].map((p, i) => ({ t, id: `${t}-${p}`, i })));
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: MD },
    matchdayState: { matchdayId: "md-7" },
    teams: namen.map((teamId) => ({ teamId, name: teamId, humanControlled: teamId === "M", cash: 100 })),
    players: spieler.map((s) => ({ id: s.id, name: s.id, rating: 90 - s.i * 15, marketValue: 50 - s.i * 10, traitsPositive: [], traitsNegative: [], disciplineRatings: {}, ...(s.i === 0 ? { persoenlichkeit: { LOY: 40, FAI: 60, RAM: 80, AGG: 60 } } : {}) })),
    rosters: spieler.map((s) => ({ id: s.id, teamId: s.t, playerId: s.id, contractLength: 1, salary: [4, 4, 4, 6, 2][s.i] })),
    playerMoraleState: spieler.map((s) => ({ teamId: s.t, playerId: s.id, morale: 60, lastUpdatedSeasonId: "season-1", reasons: [] })),
    disciplines: [],
    transferHistory: [],
    teamIdentities: [],
    contracts: [],
    seasonState: {
      seasonId: "season-1",
      ereignisse: stempel,
      menschenRegel: { ...stempel, teile },
      teamControlSettings: { M: { controlMode: "manual", ownerId: "user_local" } },
      schedule: [{ matchdayId: "md-6", homeTeamId: "M", awayTeamId: "X" }],
      matchdayResults: [{ id: "r-md-6", matchdayId: "md-6", seasonId: "season-1", status: "preview_applied" }],
      disciplineResults: [],
      playerDisciplinePerformances: [],
      disciplineSchedule: MD.map((matchdayId) => ({ seasonId: "season-1", matchdayId, discipline1: slot("sprint", 2), discipline2: slot("schach", 3) })),
    },
  } as unknown as GameState;
}

/** Ein abgelehntes Gespräch (S91, Antwort "nein") mit starkem Grund je Klub. */
function geplatzt(gs: GameState, ...teams: string[]): GameState {
  const neu: EreignisEintrag[] = teams.map((teamId) => ({
    id: `e-${teamId}`, katalogNr: "S91", ebene: "spieler", absender: "kabine", art: "brief", pflicht: false, teamId, spielerId: `${teamId}-p1`,
    seasonId: "season-1", spieltag: 6, matchdayId: "md-6", platz: "nachtrag", titel: "x", standardOptionId: "lassen", fristSpieltage: 2,
    beschwerde: { grund: "gehalt", vergleichId: `${teamId}-p4`, stark: true },
    antwort: { optionId: "nein", von: "mensch", spieltag: 6, wirkung: [] },
  }));
  return mitEreignisBuch(gs, [...ereignisEintraege(gs), ...neu]);
}

const kontext = (gewertet: number) => ({ saveId: "s", matchdayId: MD[gewertet - 1]!, gewertet, naechster: gewertet + 1 });
const lauf = (gs: GameState, gewertet: number) => menschenPresse(gs, kontext(gewertet));
const brief = (gs: GameState) => ereignisEintraege(gs).find((e) => e.katalogNr === "S92" && e.art === "brief")!;

describe("Er packt aus", () => {
  it("ein geplatztes Gespräch wird eine Geschichte mit Brief, genau einmal", () => {
    const gs = lauf(geplatzt(spielstand(), "M"), 6);
    const [s] = presseGeschichten(gs);
    expect(s).toMatchObject({ teamId: "M", playerId: "M-p1", spieltag: 6, hitze: 1, grund: "gehalt" });
    expect(brief(gs).optionen?.map((o) => o.id)).toEqual(["klaeren", "ruecken", "dagegen", "schweigen"]);
    expect(brief(gs).spieltag).toBe(7);
    expect(brief(gs).fristSpieltage).toBe(1);
    // Vor der Wahl verrät nichts die Wirkung.
    const marken = brief(gs).optionen!.flatMap((o) => markenVorDerWahl(o.folgen));
    expect(marken.every((m) => m.text.startsWith("Dein Wort"))).toBe(true);
    expect(presseGeschichten(lauf(gs, 7)).length).toBe(1);
  });

  it("höchstens drei neue Geschichten je Spieltag, KI antwortet sofort", () => {
    const gs = lauf(geplatzt(spielstand(6), "M", "T1", "T2", "T3", "T4", "T5"), 6);
    expect(presseGeschichten(gs)).toHaveLength(3);
    expect(ereignisEintraege(gs).filter((e) => e.katalogNr === "S92" && e.teamId !== "M").every((e) => e.antwort?.von === "ki")).toBe(true);
    // Alle Anstöße gelten als gelesen: nichts kommt später nach.
    expect(presseGeschichten(lauf(gs, 7)).filter((s) => s.spieltag === 7)).toHaveLength(0);
  });

  it("ohne Teil passiert nichts", () => {
    const gs = geplatzt(spielstand(1, ["versprechen", "gespraech-zwei"]), "M");
    expect(lauf(gs, 6)).toBe(gs);
  });

  it("kühlt je Spieltag ab, der Rest beim Ansehen halbiert sich", () => {
    let gs = lauf(geplatzt(spielstand(), "M"), 6);
    expect(presseAnsehenPlaetze(gs, "M")).toBe(1);
    gs = kuehleAlle(gs, { matchdayId: "md-7", gewertet: 7 });
    expect(presseGeschichten(gs)[0]).toMatchObject({ hitze: 0, rest: 1 });
    gs = kuehleAlle(gs, { matchdayId: "md-8", gewertet: 8 });
    expect(presseAnsehenPlaetze(gs, "M")).toBe(0.5);
    gs = kuehleAlle(gs, { matchdayId: "md-9", gewertet: 9 });
    expect(presseAnsehenPlaetze(gs, "M")).toBe(0);
  });

  it("wer schweigt und verliert, steht als Aufmacher im Blatt", () => {
    let gs = lauf(geplatzt(spielstand(), "M"), 6);
    gs = { ...gs, seasonState: { ...gs.seasonState, schedule: [{ matchdayId: "md-7", homeTeamId: "M", awayTeamId: "X" }], matchdayResults: [{ id: "r7", matchdayId: "md-7", seasonId: "season-1", status: "preview_applied" }], disciplineResults: [{ matchdayResultId: "r7", teamId: "M", teamPoints: 0 }, { matchdayResultId: "r7", teamId: "X", teamPoints: 2 }] } } as GameState;
    expect(duellAusgang(gs, "M", "md-7")).toBe("niederlage");
    const danach = kuehleAlle(gs, { matchdayId: "md-7", gewertet: 7 });
    expect(presseGeschichten(danach)[0]!.hitze).toBe(3);
    expect(presseGeschichten(danach)[0]!.blatt.at(-1)).toMatchObject({ t: 7, art: "lauter" });
  });

  it("Antworten wirken: klären beendet, dagegenhalten ohne Sieg macht heißer", () => {
    const gs = lauf(geplatzt(spielstand(), "M"), 6);
    const r = beantworteEreignis(gs, { eintragId: brief(gs).id, optionId: "dagegen", von: "mensch", saveId: "s" });
    expect(r.ok).toBe(true);
    expect(presseGeschichten(r.gameState)[0]).toMatchObject({ hitze: 2, antwort: "dagegen" });
    expect(presseGeschichten(antworteAufPresse(gs, "M", "geklaert"))[0]).toMatchObject({ hitze: 0, rest: 1, antwort: "klaeren" });
    expect(presseGeschichten(antworteAufPresse(gs, "M", "schweigen"))[0]).toMatchObject({ hitze: 1, antwort: "schweigen" });
  });

  it("ein zweiter Spieler hängt sich an; bei Hitze 3 einmal Kabine", () => {
    let gs = lauf(geplatzt(spielstand(), "M"), 6);
    const geschichte = presseGeschichten(gs)[0]!;
    gs = { ...gs, seasonState: { ...gs.seasonState, presse: [{ ...geschichte, hitze: 2, max: 2 } as PresseGeschichte] } };
    const zweiter = mitEreignisBuch(gs, ereignisEintraege(gs).map((e) => (e.id === "e-M" ? { ...e, presseGelesen: undefined } : e)));
    const danach = menschenPresse(zweiter, { saveId: "s", matchdayId: "md-6", gewertet: 6, naechster: null });
    expect(presseGeschichten(danach)[0]).toMatchObject({ hitze: 3, kabine: true });
    expect(presseGeschichten(danach)).toHaveLength(1);
    expect(danach.playerMoraleState?.every((m) => m.morale === 59)).toBe(true);
  });

  it("steht in Teile- und Nachrüst-Liste und kommt erst beim Saisonwechsel dazu", () => {
    expect(MENSCHEN_TEILE).toContain("presse");
    expect(MENSCHEN_NACHRUESTBAR).toContain("presse");
    const neu = stempleMenschenRegelNeuesSpiel({ season: { id: "season-1" }, seasonState: { seasonId: "season-1" } } as unknown as GameState, MENSCHEN_TEILE.filter((t) => t !== "presse"));
    expect(ruesteMenschenTeileNach(neu).neu).toEqual([]);
    const naechste = { ...neu, season: { id: "season-2" }, seasonState: { ...neu.seasonState, seasonId: "season-2" } } as GameState;
    expect(ruesteMenschenTeileNach(naechste).neu).toEqual(["presse"]);
  });
});

describe("Häufigkeit und Sätze", () => {
  const mit = (werte: Record<string, number>, stark: boolean) => {
    let gs = spielstand();
    gs = { ...gs, players: gs.players.map((p) => (p.id === "M-p1" ? { ...p, persoenlichkeit: werte } : p)) } as GameState;
    gs = geplatzt(gs, "M");
    return mitEreignisBuch(gs, ereignisEintraege(gs).map((e) => ({ ...e, beschwerde: { ...e.beschwerde!, stark } })));
  };
  const zahl = (werte: Record<string, number>, stark: boolean) => presseGeschichten(lauf(mit(werte, stark), 6)).length;

  it("je schwerer der Grund, desto leiser darf er sein; Stille bleiben still", () => {
    expect(zahl({ RAM: 58, AGG: 20 }, true)).toBe(1);
    expect(zahl({ RAM: 58, AGG: 20 }, false)).toBe(0);
    expect(zahl({ RAM: 75, AGG: 20 }, false)).toBe(1);
    expect(zahl({ RAM: 45, AGG: 45 }, true)).toBe(0);
  });

  it("höchstens eine Geschichte je Klub und Halbserie", () => {
    let gs = lauf(geplatzt(spielstand(), "M"), 6);
    gs = kuehleAlle(kuehleAlle(gs, { matchdayId: "md-7", gewertet: 7 }), { matchdayId: "md-8", gewertet: 8 });
    const nochmal = mitEreignisBuch(gs, ereignisEintraege(gs).map((e) => (e.id === "e-M" ? { ...e, presseGelesen: undefined } : e)));
    expect(presseGeschichten(lauf(nochmal, 9))).toHaveLength(1);
    expect(presseGeschichten(lauf(nochmal, 12))).toHaveLength(2);
  });
});

describe("Der Kern des Vorwurfs: jede Angabe stimmt, ohne Kern keine Geschichte", () => {
  const auftritte = (gs: GameState, zahl: Record<string, number>): GameState =>
    ({
      ...gs,
      seasonState: {
        ...gs.seasonState,
        playerDisciplinePerformances: Object.entries(zahl).flatMap(([playerId, n]) =>
          Array.from({ length: n }, (_, i) => ({ id: `${playerId}-${i}`, playerId, seasonId: "season-1", matchdayResultId: "r-md-6", matchdayId: "md-6", teamId: "M", disciplineId: "sprint", scoreContribution: 1, finalScore: 1 })),
        ),
      },
    }) as unknown as GameState;
  const nein = (gs: GameState, grund: "einsaetze" | "gehalt"): GameState => {
    const g = geplatzt(gs, "M");
    return mitEreignisBuch(g, ereignisEintraege(g).map((e) => ({ ...e, beschwerde: { grund, vergleichId: "M-p4", stark: true } })));
  };
  const zusage = (z: Partial<NonNullable<EreignisEintrag["zusage"]>>): GameState => {
    const g = geplatzt(spielstand(), "M");
    return mitEreignisBuch(
      g,
      ereignisEintraege(g).map((e) => ({
        ...e,
        beschwerde: undefined,
        zusage: { spielerId: "M-p1", einsaetze: 4, spieltage: 4, gehalten: 0, gebrochen: -5, abSpieltag: 3, bisSpieltag: 6, status: "gebrochen" as const, stand: 1, beschwerde: true as const, ...z },
      })),
    );
  };
  const saetze = (gs: GameState) => {
    const f = presseFakt(gs, "e-M", 6)!;
    return [0, 1, 2].map((i) => presseSaetze({ ...f, w: i }, { name: "Siren", gender: "f", vergleich: "Harbinger", klub: { id: "R-C", name: "Royal Court" } }));
  };

  it("Einsätze: beide Zahlen und wer stattdessen spielt; wird er nicht öfter eingesetzt, gibt es nichts", () => {
    const gs = nein(auftritte(spielstand(), { "M-p1": 2, "M-p4": 7 }), "einsaetze");
    expect(presseFakt(gs, "e-M", 6)).toMatchObject({ k: "einsaetze", e: 2, ve: 7, v: "M-p4", nach: 6 });
    for (const t of saetze(gs)) expect(t.kern).toMatch(/Harbinger.*siebenmal|siebenmal.*Harbinger/);
    const gleich = nein(auftritte(spielstand(), { "M-p1": 3, "M-p4": 3 }), "einsaetze");
    expect(presseFakt(gleich, "e-M", 6)).toBeNull();
    expect(presseGeschichten(lauf(gleich, 6))).toHaveLength(0);
  });

  it("Gehalt: wie viele mehr verdienen, nie eine Summe", () => {
    const gs = nein(spielstand(), "gehalt");
    expect(presseFakt(gs, "e-M", 6)).toMatchObject({ k: "gehalt", mehr: 1, rang: 1, vergleichRang: 4, vertragEnde: true });
    for (const t of saetze(gs)) expect(`${t.titel} ${t.kern} ${t.folge}`).not.toMatch(/\d+(,\d+)? ?C\b/);
  });

  it("gebrochenes Wort: Fenster, Zusage und Ergebnis", () => {
    const rolle = zusage({ art: "rolle", rolle: "stamm", einsaetze: 4, stand: 1 });
    expect(presseFakt(rolle, "e-M", 6)).toMatchObject({ k: "wort-einsaetze", seit: 3, bis: 6, soll: 4, ist: 1, rolle: "stamm" });
    const [a] = saetze(rolle);
    expect(a!.titel).toBe("Siren: „Man hat mir einen Stammplatz versprochen. Davon sehe ich nichts“");
    expect(a!.kern).toContain("einen Stammplatz");
    expect(presseFakt(zusage({ art: "vertrag" }), "e-M", 6)).toMatchObject({ k: "wort-vertrag", bis: 6 });
    expect(presseFakt(zusage({ art: "vertrag", gespraech: true }), "e-M", 6)).toBeNull();
    expect(presseFakt(zusage({ art: "gebaeude", gebaeude: { zielStufe: 3, fristPos: 1 } }), "e-M", 6)).toMatchObject({ k: "wort-bau", stufe: 3 });
    expect(presseFakt(zusage({ art: "einsaetze", stand: 4 }), "e-M", 6)).toBeNull();
    for (const [art, einsaetze] of [["einsaetze", 4], ["einsaetze", 1], ["vertrag", 0], ["gebaeude", 0]] as const) {
      const drei = saetze(zusage({ art, einsaetze, stand: 0, gebaeude: { zielStufe: 3, fristPos: 1 } }));
      for (const teil of ["titel", "zitat", "kern"] as const) expect(new Set(drei.map((t) => t[teil])).size).toBe(3);
      for (const t of drei) {
        expect(t.kern).toContain("Royal Court");
        expect(`${t.titel} ${t.kern} ${t.folge}`).not.toMatch(/Royal Court Siren|Siren Royal Court/);
        expect(`${t.titel} ${t.kern} ${t.folge}`).not.toMatch(/packt aus|Bilanz|Insgesamt|\b([0-9]|1[0-2]) (Spiele?|Einsätze)\b/);
      }
    }
  });

  it("Zeitung und Brief nennen denselben Kern", () => {
    const gs = lauf(nein(spielstand(), "gehalt"), 6);
    const f = presseGeschichten(gs)[0]!.blatt[0]!.f!;
    expect(f.k).toBe("gehalt");
    expect(brief(gs).text![1]).toMatch(/M-p4/);
    expect(brief(gs).optionen![0]!.folgen.some((x) => x.art === "versprechen" && x.versprechen !== "vertrag")).toBe(false);
  });
});
