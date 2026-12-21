import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { baueBericht, berichtAlsMarkdown, EntwicklungsVerfolger, liesPunkt, type Lesehilfen } from "../scripts/saisonlauf-bericht";

// Bericht des Ein-Saison-Tests (Chris, 21.12.): Kunstdaten statt Lauf, damit die Auswertung (Vermögen, Marktwert, Entwicklung nach Quelle, Gebäude, Wechsel, Ampel)
// geprüft ist, ohne eine Saison zu spielen. Regel: docs/regeln/messweg-saisonlauf.md.

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"];
const spieler = (id: string, mw: number, attr: number, rating = 50): Player =>
  ({ id, name: id, marketValue: mw, rating, attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, attr])) }) as unknown as Player;

type Bau = { id: string; mw: number; attr: number; rating?: number };
function stand(opt: { kasseA: number; gehaltA: number; kader: Record<string, Bau[]>; stufenA: Record<string, number>; ausland: Bau[]; frei?: Bau[]; historie?: unknown[] }): GameState {
  const alle = [...Object.values(opt.kader).flat(), ...opt.ausland, ...(opt.frei ?? [{ id: "frei1", mw: 5, attr: 10 }])];
  return {
    season: { id: "S1" },
    gamePhase: "regular_season",
    matchdayState: { matchdayId: "MD01" },
    players: alle.map((b) => spieler(b.id, b.mw, b.attr, b.rating)),
    teams: [
      { teamId: "A", name: "Team A", cash: opt.kasseA, humanControlled: false },
      { teamId: "B", name: "Team B", cash: 100, humanControlled: true },
    ],
    rosters: Object.entries(opt.kader).flatMap(([teamId, liste]) => liste.map((b) => ({ teamId, playerId: b.id, salary: teamId === "A" ? opt.gehaltA / liste.length : 20 }))),
    seasonState: { teamFacilities: { A: { facilities: Object.fromEntries(Object.entries(opt.stufenA).map(([id, level]) => [id, { level }])) }, B: { facilities: { trainingszentrum: { level: 1 } } } } },
    schattenWelt: { teams: [{ id: "AUR-1-01", k: "AUR", liga: 1, kasse: 500, spieler: opt.ausland.map((b) => ({ p: b.id, g: 10, e: 1 })) }], handel: [{ saison: 1, intern: 2, internVolumen: 40, vonUns: 1, vonUnsVolumen: 12 }] },
    transferHistory: opt.historie ?? [],
  } as unknown as GameState;
}

const hilfen: Lesehilfen = { ligaVon: (_g, t) => (t === "A" ? "liga1" : "liga2"), festeEinnahmen: (_g, t) => (t === "A" ? 100 : 200) };

describe("Bericht des Ein-Saison-Tests", () => {
  const g0 = stand({
    kasseA: 50,
    gehaltA: 90,
    kader: { A: [{ id: "a1", mw: 40, attr: 30 }, { id: "a2", mw: 20, attr: 30 }], B: [{ id: "b1", mw: 10, attr: 20 }] },
    stufenA: { trainingszentrum: 1 },
    ausland: [{ id: "x1", mw: 30, attr: 40 }],
  });
  // Spätere Lage: a2 weg (in den freien Markt), a3 neu, a1 gewinnt Marktwert und Attribute, Team A baut ein Gebäude und rutscht in Gehalt/fest über die Sperre.
  const g1 = stand({
    kasseA: 20,
    gehaltA: 130,
    kader: { A: [{ id: "a1", mw: 50, attr: 32, rating: 51 }, { id: "a3", mw: 15, attr: 25 }], B: [{ id: "b1", mw: 10, attr: 20 }] },
    stufenA: { trainingszentrum: 2, stadion: 1 },
    ausland: [{ id: "x1", mw: 30, attr: 40 }],
    frei: [{ id: "frei1", mw: 5, attr: 10 }, { id: "a2", mw: 20, attr: 30 }],
    historie: [
      { transferType: "buy", source: "ki", fromTeamId: null, toTeamId: "A", fee: 15, grund: "umbau kader 11/14" },
      { transferType: "sell", source: "ki", fromTeamId: "A", toTeamId: null, fee: 20, grund: "cash_verkauf" },
    ],
  });

  const p0 = liesPunkt(g0, { label: "nach-draft", typ: "draft", saisonNr: 1, hilfen, historie: [], entwicklung: null });
  const entw = { A: { spieler: 2, mitFaktoren: 1, quellen: { einsaetze: 1, training: 4, einrichtung: 1, anlage: 0, team: 0, entfaltung: 0, abbauAlter: 0.5, abbauRest: 0.5, deckeVerlust: 0 } } };
  const p1 = liesPunkt(g1, { label: "saisonende-s1", typ: "ende", saisonNr: 1, hilfen, historie: g1.transferHistory, entwicklung: entw });

  it("Vermögen ist Kasse plus Marktwert des Kaders, Ausland steht in eigener Gruppe", () => {
    const a = p0.teams.find((t) => t.teamId === "A")!;
    expect(a.kaderMw).toBe(60);
    expect(a.vermoegen).toBe(110);
    expect(a.gruppe).toBe("OLY-L1");
    expect(a.gehaltZuFestPct).toBe(90);
    const aur = p0.teams.find((t) => t.teamId === "AUR-1-01")!;
    expect(aur.gruppe).toBe("AUR-L1");
    expect(aur.vermoegen).toBe(530);
    expect(aur.stufen).toBeNull();
  });

  const b = baueBericht([p0, p1]);

  it("trennt Marktwert gleicher Spieler von Zu- und Abgängen", () => {
    const l1 = b.marktwert.find((m) => m.gruppe === "OLY-L1")!;
    expect(l1.gleicheSpieler).toBe(1);
    expect(l1.gleicheDelta).toBe(10);
    expect(l1.gleichePct).toBe(25);
    expect(l1.zugaenge).toBe(1);
    expect(l1.zugangMw).toBe(15);
    expect(l1.abgaenge).toBe(1);
    expect(l1.abgangMw).toBe(20);
  });

  it("zeigt gebaute Stufen und neue Gebäude", () => {
    const l1 = b.gebaeude.find((x) => x.gruppe === "OLY-L1")!;
    expect(l1.teamsMitBau).toBe(1);
    expect(l1.stufenNeu).toBe(2);
    expect(l1.gebaut.map((x) => `${x.gebaeude}:${x.von}>${x.nach}`).sort()).toEqual(["stadion:0>1", "trainingszentrum:1>2"]);
    expect(b.gebaeude.find((x) => x.gruppe === "AUR-L1")).toBeUndefined();
  });

  it("zählt Wechsel mit Grund (Kaufgrund ohne Kader-Zusatz) und leitet Bewegungen je Gebiet ab", () => {
    const z = b.transfers[1]!.zeilen;
    expect(z.find((x) => x.art === "buy")!.grund).toBe("umbau");
    expect(z.find((x) => x.art === "sell")!.grund).toBe("cash_verkauf");
    const bw = b.bewegungen[0]!.zeilen;
    expect(bw.find((x) => x.von === "OLY-L1" && x.nach === "frei")?.anzahl).toBe(1);
    expect(bw.find((x) => x.von === "neu" && x.nach === "OLY-L1")?.art).toBe("neu in der Welt");
  });

  it("rechnet die Entwicklung je Spieler und erklärt sie aus dem Verlauf", () => {
    const l1 = b.entwicklung.find((e) => e.gruppe === "OLY-L1")!;
    // Gleiche Spieler im Abschnitt: nur a1 (a2 gegangen, a3 neu ohne Vorwert): Δ Attribute 12 × 2 = 24.
    expect(l1.spieler).toBe(1);
    expect(l1.dAttrJeSpieler).toBe(24);
    expect(l1.dStaerkeJeSpieler).toBe(1);
    expect(l1.quellenJeSpieler?.einrichtung).toBe(0.5);
    expect(l1.quellenNetto).toBe(2.5);
    expect(l1.mitFaktorenPct).toBe(50);
    const auf = b.entwicklung.find((e) => e.gruppe === "AUR-L1")!;
    expect(auf.quellenJeSpieler).toBeNull();
    expect(auf.dAttrJeSpieler).toBe(0);
  });

  it("macht die Ampel: Gehalt über der Sperre ist rot, Vermögen von Team A fällt, Befunde stehen im Markdown", () => {
    const l1 = b.ampel.find((a) => a.gruppe === "OLY-L1")!;
    expect(l1.gehaltZuFest).toBe("rot");
    expect(l1.kader).toBe("rot");
    expect(b.befunde.some((x) => x.kennzahl === "Gehalt zu festen Einnahmen" && x.farbe === "rot")).toBe(true);
    const md = berichtAlsMarkdown(b);
    expect(md).toContain("## Ampel");
    expect(md).toContain("🔴 rot");
    expect(md).toContain("Spielerentwicklung nach Quelle");
    expect(md).toContain("Gebäude");
    expect(md.indexOf("## Ampel")).toBeLessThan(md.indexOf("## Liga und Gebiet je Kontrollpunkt"));
  });
});

describe("EntwicklungsVerfolger", () => {
  const faktoren = { budget: 1, routeBasis: 1, spezialtrakt: 1, zentrum: 2, akademie: 1, team: 1, potenzial: 1, wesenszuege: 1 };
  const tag = { t: 2, l: 1, a: 0.5 };
  it("legt am ersten Punkt nur die Basis und teilt danach die neuen Tage nach Quelle auf", () => {
    const g = stand({ kasseA: 1, gehaltA: 1, kader: { A: [{ id: "a1", mw: 1, attr: 1 }] }, stufenA: {}, ausland: [] });
    const v = new EntwicklungsVerfolger();
    let tage = [tag];
    const hilfenV = {
      tageVon: () => tage,
      faktoren: () => new Map([["a1", { faktoren, entfaltungAnteil: 0, abbauAlterAnteil: 0.5, deckeVerlust: 0 }]]),
    };
    expect(v.erfasse(g, hilfenV, true)).toBeNull();
    tage = [tag, tag, tag];
    const e = v.erfasse(g, hilfenV, false)!;
    expect(e.A!.spieler).toBe(1);
    expect(e.A!.mitFaktoren).toBe(1);
    // Zwei neue Tage: T = 4 wird mit Zentrum-Faktor 2 zur Hälfte Einrichtung; L = 2; A = 1, davon die Hälfte Alter.
    expect(e.A!.quellen.einrichtung).toBeCloseTo(2, 5);
    expect(e.A!.quellen.training).toBeCloseTo(2, 5);
    expect(e.A!.quellen.einsaetze).toBeCloseTo(2, 5);
    expect(e.A!.quellen.abbauAlter).toBeCloseTo(0.5, 5);
  });
});
