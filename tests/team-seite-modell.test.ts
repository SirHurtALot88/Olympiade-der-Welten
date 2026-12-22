/**
 * TEAM-SEITE (28.11., docs/design/team-seite-bau-28-11.md): Rechenstelle des Depth Charts und der Kader-Karten.
 *
 * Festgehalten wird, was beim Bau leicht kippt:
 *  - die Engstelle misst gegen den LIGA-SCHNITT der Disziplin (nicht gegen eine feste 60), mit Klemmen;
 *  - Verletzte stehen an ihrer normalen Stelle der Reihe, markiert (Chris 18.12.), belegen aber nie einen Einsatzplatz und sind in „fehlt“ benannt (Chris 18.11.: nicht einsetzbar);
 *  - die Linie Einsatz/Bank folgt den Plaetzen der Disziplin, die Zellen sind nach Eignung geordnet;
 *  - „tragende Spieler“ zaehlen Einsatzplaetze und Top-6-Plaetze aus DERSELBEN Rangfolge wie die Reihen;
 *  - im Nebel (fremde Teams) wird nach dem unteren Rand der Stufe sortiert und gezaehlt, nie nach dem wahren Wert;
 *  - Verlaengern ist ausserhalb des letzten Vertragsjahres grau mit Hinweis, Verkaufen immer erlaubt (nur Phase/Rechte).
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stufeFuer } from "@/lib/foundation/stufen-farbe";
import { formatAchsenWert, formatMvsKarte, formatPpKarte, kartenRaster, verkaufenStatus, verlaengernStatus } from "@/lib/foundation/team-seite-karten";
import {
  FAEHIG_ANTEIL,
  SCHWELLE_MAX,
  SCHWELLE_MIN,
  baueDepthChart,
  berechneEngstellenSchwellen,
  ligaFeldJeKader,
  ligaFelder,
  ligaRangVon,
  sichtbarerWert,
  sortiereReihen,
  type TeamRangZeile,
} from "@/lib/foundation/team-seite-modell";

type Spieler = { id: string; name: string; fatigue: number; disciplineRatings: Record<string, number> };

function zustand(spieler: Array<{ team: string } & Spieler>, verletzt: string[] = []): Pick<GameState, "players" | "rosters" | "disciplines" | "seasonState"> {
  return {
    players: spieler.map(({ team: _t, ...p }) => p) as unknown as GameState["players"],
    rosters: spieler.map((p) => ({ teamId: p.team, playerId: p.id })) as unknown as GameState["rosters"],
    disciplines: [
      { id: "hockey", name: "Hockey", category: "power", weight: 1, displayOrder: 1, playerCount: 2 },
      { id: "schach", name: "Schach", category: "mental", weight: 1, displayOrder: 2, playerCount: 1 },
    ] as unknown as GameState["disciplines"],
    seasonState: {
      playerAvailabilityState: verletzt.map((id) => ({ playerId: id, teamId: "A", fatigue: 0, injuryStatus: "injured" })),
    } as unknown as GameState["seasonState"],
  };
}

const p = (team: string, id: string, hockey: number, schach: number, fatigue = 10) => ({ team, id, name: id.toUpperCase(), fatigue, disciplineRatings: { hockey, schach } });
const PLAETZE = new Map<string, number | null>([["hockey", 2], ["schach", 1]]);

const RANG = (teamId: string): TeamRangZeile => ({
  teamId,
  totalRank: 1,
  powRank: 2,
  speRank: 1,
  menRank: 3,
  socRank: 1,
  disciplineRanks: { hockey: 4, schach: 7 },
  scorePack: { total: 0, pow: 0, spe: 0, men: 0, soc: 0, disciplines: {} },
});

describe("Engstellen-Schwelle relativ zum Liga-Schnitt", () => {
  it("rechnet FAEHIG_ANTEIL x Liga-Einsatzschnitt, nicht eine feste 60", () => {
    // Liga: Team A (Hockey 80, 60), Team B (Hockey 50, 40) -> Einsatzschnitt = (80+60+50+40)/4 = 57,5
    const gs = zustand([p("A", "a1", 80, 50), p("A", "a2", 60, 50), p("B", "b1", 50, 30), p("B", "b2", 40, 30)]);
    const s = berechneEngstellenSchwellen({ gameState: gs, plaetze: PLAETZE });
    expect(s.get("hockey")!.ligaSchnitt).toBe(57.5);
    expect(s.get("hockey")!.schwelle).toBeCloseTo(FAEHIG_ANTEIL * 57.5, 1);
    expect(s.get("hockey")!.schwelle).not.toBe(60);
  });

  it("klemmt nach unten und oben und faellt ohne Daten auf 60 zurueck", () => {
    const schwach = zustand([p("A", "a1", 5, 5), p("B", "b1", 5, 5)]);
    expect(berechneEngstellenSchwellen({ gameState: schwach, plaetze: PLAETZE }).get("hockey")!.schwelle).toBe(SCHWELLE_MIN);
    const stark = zustand([p("A", "a1", 99, 99), p("A", "a2", 99, 99), p("B", "b1", 99, 99), p("B", "b2", 99, 99)]);
    expect(berechneEngstellenSchwellen({ gameState: stark, plaetze: PLAETZE }).get("hockey")!.schwelle).toBe(SCHWELLE_MAX);
    const leer = { ...zustand([]), disciplines: schwach.disciplines };
    expect(berechneEngstellenSchwellen({ gameState: leer, plaetze: PLAETZE }).get("hockey")).toEqual({ ligaSchnitt: null, schwelle: 60 });
  });

  it("ignoriert Verletzte beim Liga-Schnitt", () => {
    const gs = zustand([p("A", "a1", 80, 50), p("A", "a2", 20, 50)], ["a2"]);
    expect(berechneEngstellenSchwellen({ gameState: gs, plaetze: PLAETZE }).get("hockey")!.ligaSchnitt).toBe(80);
  });
});

describe("Depth Chart", () => {
  const gs = zustand([p("A", "a1", 90, 40, 70), p("A", "a2", 70, 60), p("A", "a3", 30, 80), p("A", "a4", 95, 20), p("B", "b1", 60, 60), p("B", "b2", 55, 50)], ["a4"]);
  const schwellen = berechneEngstellenSchwellen({ gameState: gs, plaetze: PLAETZE });
  const eingabe = (stufe: 0 | 1 | 2 = 2) => ({
    gameState: gs,
    teamId: "A",
    plaetze: PLAETZE,
    schwellen,
    rangLiga: new Map([["A", RANG("A")]]),
    rangAlle: new Map([["A", RANG("A")]]),
    stufeVon: () => stufe,
  });

  it("ordnet nach Eignung, setzt die Linie nach den Plaetzen und zeigt Verletzte markiert an ihrer Stelle", () => {
    const m = baueDepthChart(eingabe());
    const hockey = m.tafeln.flatMap((t) => t.reihen).find((r) => r.disziplinId === "hockey")!;
    // a4 (95) ist verletzt: er steht vorn, belegt aber keinen Einsatzplatz; a1 und a2 sind die ersten zwei Gesunden.
    expect(hockey.zellen.slice(0, 4).map((z) => z?.playerId)).toEqual(["a4", "a1", "a2", "a3"]);
    expect(hockey.zellen.map((z) => z?.einsatzplatz)).toEqual([false, true, true, false, undefined, undefined]);
    expect(hockey.zellen.map((z) => z?.verletzt)).toEqual([true, false, false, false, undefined, undefined]);
    // a4 (95) waere der beste: er fehlt auf einem Einsatzplatz.
    expect(hockey.fehlt.map((f) => f.playerId)).toEqual(["a4"]);
  });

  it("zaehlt faehige Spieler gegen die relative Schwelle und markiert Engstellen", () => {
    const m = baueDepthChart(eingabe());
    const schach = m.tafeln.flatMap((t) => t.reihen).find((r) => r.disziplinId === "schach")!;
    expect(schach.plaetze).toBe(1);
    expect(schach.faehig).toBe(schach.zellen.filter((z) => z && z.wert >= schach.schwelle).length);
    const schwach = zustand([p("A", "x1", 10, 10), p("A", "x2", 12, 12), p("B", "y1", 80, 80), p("B", "y2", 80, 80)]);
    const sch = berechneEngstellenSchwellen({ gameState: schwach, plaetze: PLAETZE });
    const mm = baueDepthChart({ ...eingabe(), gameState: schwach, schwellen: sch });
    expect(mm.engstellen.length).toBeGreaterThan(0);
    expect(mm.engstellen.every((r) => r.duenn && r.faehig < r.plaetze)).toBe(true);
  });

  it("tragende Spieler: Einsatzplaetze und Top-6 aus derselben Rangfolge wie die Reihen", () => {
    const m = baueDepthChart(eingabe());
    const alleReihen = m.tafeln.flatMap((t) => t.reihen);
    for (const t of m.tragende.filter((x) => !x.verletzt)) {
      const start = alleReihen.filter((r) => r.zellen.some((z) => z?.playerId === t.playerId && z.einsatzplatz)).length;
      const top6 = alleReihen.filter((r) => r.zellen.some((z) => z?.playerId === t.playerId)).length;
      expect(t.start).toBe(start);
      expect(t.top6).toBe(top6);
    }
    // Verletzte zaehlen mit der Stelle, die sie ohne Verletzung haetten (Chris 18.12.): a4 (95) ist in Hockey vorn.
    const a4 = m.tragende.find((t) => t.playerId === "a4")!;
    expect(a4.verletzt).toBe(true);
    expect(a4.top6).toBe(alleReihen.filter((r) => r.zellen.some((z) => z?.playerId === "a4")).length);
    expect(a4.startIn).toContain("hockey");
    // a1 ist in Hockey Platz 1: haelt dort einen Einsatzplatz.
    expect(m.tragende.find((t) => t.playerId === "a1")!.startIn).toContain("hockey");
  });

  it("markiert muede Spieler ab der Belastungsgrenze", () => {
    const m = baueDepthChart(eingabe());
    const z = m.tafeln.flatMap((t) => t.reihen).find((r) => r.disziplinId === "hockey")!.zellen.find((c) => c?.playerId === "a1")!;
    expect(z.playerId).toBe("a1");
    expect(z.muede).toBe(true);
  });

  it("Nebel: sortiert und zaehlt nach dem unteren Rand der Stufe, zeigt nie die exakte Zahl", () => {
    const m = baueDepthChart(eingabe(0));
    const hockey = m.tafeln.flatMap((t) => t.reihen).find((r) => r.disziplinId === "hockey")!;
    // Zelle 0 ist der verletzte a4 (95), Zelle 1 a1 (90), Zelle 2 a2 (70).
    // Der oberste Korb reicht bis 100 (Chris, 22.12.: mehr als 100 gibt es nicht).
    expect(hockey.zellen[1]).toMatchObject({ wert: 90, text: "90–100" });
    expect(hockey.zellen[2]).toMatchObject({ wert: 70, text: "70–79" });
    const beobachtet = baueDepthChart(eingabe(1));
    expect(beobachtet.tafeln.flatMap((t) => t.reihen).find((r) => r.disziplinId === "hockey")!.zellen[2]).toMatchObject({ wert: 70, text: "70–74" });
    expect(sichtbarerWert(73, 2)).toEqual({ sortWert: 73, text: "73" });
  });

  it("Reihenfolge: Spielplan bleibt, Liga-Rang sortiert Rang 1 zuerst, Engstellen zuerst", () => {
    const m = baueDepthChart(eingabe());
    const reihen = m.tafeln.flatMap((t) => t.reihen);
    const nachRang = sortiereReihen(reihen, "staerke").map((r) => r.rangLiga);
    expect(nachRang).toEqual([...nachRang].sort((a, b) => (a ?? 999) - (b ?? 999)));
    expect(sortiereReihen(reihen, "achse").map((r) => r.disziplinId)).toEqual(reihen.map((r) => r.disziplinId));
  });
});

describe("Zahlenfarben relativ zur eigenen Liga (16.12.)", () => {
  // Feld 1..100: Rang 1 = 100, 100 Werte.
  const feld = Array.from({ length: 100 }, (_, i) => i + 1);

  const stufe = (w: number, f: readonly number[] | undefined) => stufeFuer({ wert: w, skala: "liga", feld: f })?.stufe ?? null;

  it("Sieben Stufen nach Anteil strikt Besserer: 10/20/30/70/80/90 %", () => {
    expect([100, 91, 90].map((w) => stufe(w, feld))).toEqual([1, 1, 2]);
    expect([81, 80, 71, 70].map((w) => stufe(w, feld))).toEqual([2, 3, 3, 4]);
    expect([31, 30, 21, 20].map((w) => stufe(w, feld))).toEqual([4, 5, 5, 6]);
    expect([11, 10, 1].map((w) => stufe(w, feld))).toEqual([6, 7, 7]);
  });

  it("gleicher Zahlenwert, andere Liga: andere Stufe (42 im schwachen Feld ist nicht rot)", () => {
    const schwach = Array.from({ length: 100 }, (_, i) => 20 + i * 0.4);
    const stark = Array.from({ length: 100 }, (_, i) => 40 + i * 0.6);
    expect(stufe(42, schwach)).toBe(4);
    expect(stufe(42, stark)).toBe(7);
  });

  it("Rang zaehlt strikt bessere; Gleichstand teilt den Rang; ohne Feld keine Farbe", () => {
    expect(ligaRangVon(50, [60, 50, 50, 40])).toBe(2);
    expect(stufe(85, undefined)).toBeNull();
    expect(stufe(50, [50])).toBeNull();
  });

  it("Feld = nur Kader der eigenen Liga", () => {
    const z = zustand([p("A", "a1", 90, 10), p("A", "a2", 80, 10), p("B", "b1", 20, 10), p("C", "c1", 99, 10)]);
    (z.seasonState as unknown as { leagueByTeamId: Record<string, string> }).leagueByTeamId = { A: "liga1", B: "liga1", C: "liga2" };
    expect(ligaFelder(z, "A").get("hockey")!.sort((x, y) => y - x)).toEqual([90, 80, 20]);
    expect(ligaFelder(z, "C").get("hockey")).toEqual([99]);
  });

  it("Feld = die sechs Besten je Kader: Bankspieler verwaessern den Vergleich nicht (48 ist im Mittelfeld nicht blau)", () => {
    const spieler = [];
    // Zwei Kader mit je sieben Spielern: sechs Gute (60..55) und ein Schwacher (5), der nicht zaehlt.
    for (const team of ["A", "B"]) {
      for (let i = 0; i < 6; i += 1) spieler.push(p(team, `${team}${i}`, 60 - i, 10));
      spieler.push(p(team, `${team}x`, 5, 10));
    }
    const z = zustand(spieler);
    const feld = ligaFelder(z, "A").get("hockey")!;
    expect(feld).toHaveLength(12);
    expect(Math.min(...feld)).toBe(55);
    expect(stufe(55, feld)).toBeGreaterThanOrEqual(5);
    expect(stufe(60, feld)).toBe(1);
  });

  it("Depth Chart: Zelle traegt Liga-Rang nur bei exaktem Wert", () => {
    const z = zustand([p("A", "a1", 90, 10), p("A", "a2", 80, 10), p("B", "b1", 20, 10)]);
    const sicht = (id: string): 0 | 1 | 2 => (id === "a2" ? 0 : 2);
    const m = baueDepthChart({
      gameState: z,
      teamId: "A",
      plaetze: PLAETZE,
      schwellen: berechneEngstellenSchwellen({ gameState: z, plaetze: PLAETZE }),
      rangLiga: new Map([["A", RANG("A")]]),
      rangAlle: new Map([["A", RANG("A")]]),
      stufeVon: sicht,
    });
    const reihe = m.tafeln.flatMap((t) => t.reihen).find((r) => r.disziplinId === "hockey")!;
    expect(reihe.zellen[0]).toMatchObject({ ligaRang: 1, ligaGroesse: 3 });
    expect(reihe.zellen[1]!.ligaRang).toBeNull();
  });
});

describe("Kader-Karten: Raster und Knoepfe", () => {
  it("zwei Reihen, mindestens sechs Spalten, freie Plaetze bis zum Soll", () => {
    expect(kartenRaster(10, 10)).toEqual({ spalten: 6, frei: 2 });
    expect(kartenRaster(13, 10)).toEqual({ spalten: 7, frei: 1 });
    expect(kartenRaster(8, 10)).toEqual({ spalten: 6, frei: 4 });
  });

  it("Verlaengern ist ausserhalb des letzten Vertragsjahres grau mit Hinweis", () => {
    const basis = { darfVerwalten: true, aktionenFrei: true, inSaisonOffen: false, beschaeftigt: false, phasenHinweis: null };
    const lang = verlaengernStatus({ ...basis, restSaisons: 3 });
    expect(lang.aktiv).toBe(false);
    expect(lang.titel).toMatch(/letzten Vertragsjahr/);
    expect(verlaengernStatus({ ...basis, restSaisons: 1 }).aktiv).toBe(true);
    expect(verlaengernStatus({ ...basis, restSaisons: 1, aktionenFrei: false, inSaisonOffen: true }).aktiv).toBe(true);
    const gesperrt = verlaengernStatus({ ...basis, restSaisons: 1, aktionenFrei: false, phasenHinweis: "Phase zu" });
    expect(gesperrt).toEqual({ aktiv: false, titel: "Phase zu" });
    expect(verlaengernStatus({ ...basis, restSaisons: 1, darfVerwalten: false }).aktiv).toBe(false);
  });

  it("Verkaufen kennt keine Kadergroessen-Bremse, nur Rechte, Phase und laufende Vorgaenge", () => {
    const basis = { darfVerwalten: true, aktionenFrei: true, beschaeftigt: false, phasenHinweis: null };
    expect(verkaufenStatus(basis).aktiv).toBe(true);
    expect(verkaufenStatus({ ...basis, beschaeftigt: true }).aktiv).toBe(false);
    expect(verkaufenStatus({ ...basis, darfVerwalten: false }).aktiv).toBe(false);
    expect(verkaufenStatus({ ...basis, aktionenFrei: false, phasenHinweis: "Fenster zu" }).titel).toBe("Fenster zu");
  });
});

describe("Kartenzahlen: MVS, PP und Achsenwerte (Fund 28.11.)", () => {
  it("MVS wird mit einer Nachkommastelle gezeigt und ist über den Kader nicht konstant (0,5 bis 2,5 darf nicht zu „1“ werden)", () => {
    const werte = [0.5, 0.5, 1, 2.5, 0.7];
    const gezeigt = werte.map(formatMvsKarte);
    expect(gezeigt).toEqual(["0,5", "0,5", "1,0", "2,5", "0,7"]);
    expect(new Set(gezeigt).size).toBeGreaterThan(1);
  });

  it("ohne Wertung steht ein Strich statt einer Zahl (wie mvsAlsGuete der alten Karte)", () => {
    expect(formatMvsKarte(0)).toBe("—");
    expect(formatMvsKarte(null)).toBe("—");
    expect(formatPpKarte(null)).toBe("—");
    expect(formatPpKarte(4.4)).toBe("4,4");
  });

  it("Achsenwerte sind ganze Zahlen, keine Rohzahlen mit Punkt", () => {
    expect(formatAchsenWert(34.04)).toBe("34");
    expect(formatAchsenWert(53.24)).toBe("53");
    expect(formatAchsenWert(null)).toBe("—");
  });
});

describe("Vergleichsfeld Liga fuer eine Spielerzahl (Farbkonzept, ligaFeldJeKader)", () => {
  const rosters = [
    ...Array.from({ length: 8 }, (_, i) => ({ teamId: "t1", playerId: `a${i}` })),
    ...Array.from({ length: 3 }, (_, i) => ({ teamId: "t2", playerId: `b${i}` })),
  ];
  const gs = { rosters, seasonState: {} } as unknown as Pick<GameState, "rosters" | "seasonState">;
  const wert = (id: string) => (id.startsWith("a") ? 90 - Number(id.slice(1)) : 50 + Number(id.slice(1)));

  it("nimmt je Kader nur die besten sechs, alle Kader zusammen", () => {
    const feld = ligaFeldJeKader(gs, "t1", wert);
    expect(feld.length).toBe(6 + 3);
    expect(Math.max(...feld)).toBe(90);
    expect(feld).not.toContain(83); // a7 ist nur der achte Spieler von t1
  });

  it("laesst Spieler ohne Wert aus und zaehlt jeden Spieler nur einmal", () => {
    const doppelt = { ...gs, rosters: [...rosters, { teamId: "t2", playerId: "a0" }] } as unknown as Pick<GameState, "rosters" | "seasonState">;
    expect(ligaFeldJeKader(doppelt, "t1", wert).length).toBe(9);
    expect(ligaFeldJeKader(gs, "t1", (id) => (id === "a0" ? null : wert(id))).length).toBe(9);
  });
});

describe("Verlängern mit Vertrags-Sperre", () => {
  it("sperrt den Knopf und nennt den Grund, auch im letzten Vertragsjahr", () => {
    const status = verlaengernStatus({ restSaisons: 1, darfVerwalten: true, aktionenFrei: true, inSaisonOffen: true, beschaeftigt: false, phasenHinweis: null, sperrText: "erst am Saisonende möglich" });
    expect(status).toEqual({ aktiv: false, titel: "Verlängern ist erst am Saisonende möglich" });
  });
});
