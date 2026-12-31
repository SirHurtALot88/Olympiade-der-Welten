/**
 * TEAM-SEITE 29.11.: Rechenstellen der Reiter Verträge, Transfers, Profil und der Liga-Übersicht
 * (`lib/foundation/team-seiten-ansichten.ts`) und der Nebel für fremde Teams (Entscheidungen 5 und 6 vom 24.11.).
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import {
  anteilAmGehalt,
  auslaufStand,
  formatSpanne,
  gebundenInSaison,
  gehaltsSpanne10,
  gehaltsStufe4,
  kasseSpanne,
  rangAbsteigend,
  saisonText,
  sortiereLiga,
  transferBilanz,
  transferFarbSkala,
  transferZeilen,
  vertrauenGrob,
  wegText,
  zeitText,
  wunschAnteile,
  zahlTausend,
  type LigaZeile,
} from "@/lib/foundation/team-seiten-ansichten";

describe("Kasse fremder Teams: Spanne mit wechselnder Breite", () => {
  it("der wahre Wert liegt immer in der Spanne, Breite 10 bis 30 in 5er-Schritten", () => {
    for (let k = -40; k <= 160; k += 0.7) {
      for (const id of ["D-P", "C-C", "V-W", "Z-H"]) {
        const s = kasseSpanne(k, id, "season-2");
        expect(s.von).toBeLessThanOrEqual(k);
        expect(s.bis).toBeGreaterThan(k);
        expect(s.breite).toBeGreaterThanOrEqual(10);
        expect(s.breite).toBeLessThanOrEqual(30);
        expect(s.breite % 5).toBe(0);
        expect(s.bis - s.von).toBe(s.breite);
      }
    }
  });

  it("die Breite wechselt von Team zu Team (nicht immer dieselbe Stufe) und ist je Team und Saison stabil", () => {
    const ids = Array.from({ length: 32 }, (_, i) => `T-${i}`);
    const breiten = new Set(ids.map((id) => kasseSpanne(50, id, "season-2").breite));
    expect(breiten.size).toBeGreaterThanOrEqual(3);
    expect(kasseSpanne(50, "T-3", "season-2")).toEqual(kasseSpanne(50, "T-3", "season-2"));
    // Die Lage der Spanne um den Wert wechselt ebenfalls: nicht jeder Anfang ist ein Vielfaches der Breite.
    const anfaenge = new Set(ids.map((id) => kasseSpanne(52, id, "season-2").von));
    expect(anfaenge.size).toBeGreaterThanOrEqual(3);
  });

  it("negative Kassen und die Formatierung mit Minuszeichen", () => {
    const s = kasseSpanne(-1.2, "D-P", "season-1");
    expect(s.von).toBeLessThanOrEqual(-1.2);
    expect(formatSpanne({ von: -10, bis: 10, breite: 20 })).toBe("−10–10");
    expect(formatSpanne({ von: 20, bis: 40, breite: 20 })).toBe("20–40");
  });

  it("Gehalt eines nicht gescouteten Spielers in Stufen zu 4 C je Saison", () => {
    expect(gehaltsStufe4(6.9)).toEqual({ von: 4, bis: 8, breite: 4 });
    expect(gehaltsStufe4(8)).toEqual({ von: 8, bis: 12, breite: 4 });
    expect(gehaltsStufe4(0.2)).toEqual({ von: 0, bis: 4, breite: 4 });
  });

  it("Gehaltssumme in 10er-Schritten", () => {
    expect(gehaltsSpanne10(44.4)).toEqual({ von: 40, bis: 50, breite: 10 });
    expect(gehaltsSpanne10(70.4)).toEqual({ von: 70, bis: 80, breite: 10 });
    expect(formatSpanne(gehaltsSpanne10(39.99))).toBe("30–40");
  });
});

describe("Verträge: Auslauf und gebundene Gehälter", () => {
  const eingaben = [
    { restSaisons: 1, gehalt: 9.6, plan: null },
    { restSaisons: 1, gehalt: 8.9, plan: null },
    { restSaisons: 3, gehalt: 6, plan: [{ seasonOffset: 0, salary: 7 }, { seasonOffset: 1, salary: 6 }, { seasonOffset: 2, salary: 5 }] },
    { restSaisons: 6, gehalt: 2, plan: null },
  ];

  it("zählt, wann Verträge enden (Saison 1, 2, 3, später)", () => {
    const s = auslaufStand(eingaben);
    expect(s.nach).toEqual([2, 0, 1, 1]);
    expect(s.gesamt).toBe(4);
  });

  it("gebunden je Saison: Zahlplan vor Jahresgehalt, nichts nach der Laufzeit", () => {
    // Gelaufene Jahre sind vorne weggefallen, `seasonOffset` zählt weiter: es gilt die Position im Plan.
    const gekuerzt = { restSaisons: 2, gehalt: 4, plan: [{ seasonOffset: 1, salary: 4 }, { seasonOffset: 2, salary: 3 }] };
    expect([1, 2, 3].map((n) => gebundenInSaison(gekuerzt, n))).toEqual([4, 3, 0]);
    expect(gebundenInSaison(eingaben[2]!, 1)).toBe(7);
    expect(gebundenInSaison(eingaben[2]!, 2)).toBe(6);
    expect(gebundenInSaison(eingaben[2]!, 3)).toBe(5);
    expect(gebundenInSaison(eingaben[2]!, 4)).toBe(0);
    expect(gebundenInSaison(eingaben[0]!, 2)).toBe(0);
    const s = auslaufStand(eingaben);
    expect(s.gebunden[0]).toBeCloseTo(9.6 + 8.9 + 7 + 2, 6);
    expect(s.gebunden[3]).toBeCloseTo(2, 6);
  });

  it("Anteil am Gehalt: nur mit Gehalt und positiver Summe", () => {
    expect(anteilAmGehalt(7, 70)).toBeCloseTo(10, 6);
    expect(anteilAmGehalt(null, 70)).toBeNull();
    expect(anteilAmGehalt(7, 0)).toBeNull();
  });
});

function spiel(): GameState {
  return {
    season: { id: "season-2", name: "Saison 2" },
    teams: [
      { teamId: "A", name: "Alpha" },
      { teamId: "B", name: "Beta" },
    ],
    players: [{ id: "p1", name: "Eins" }],
    transferHistory: [
      { id: "t1", playerId: "p1", playerName: "Eins", seasonId: "season-2", matchdayId: "season-2-md-3", phase: "matchday", source: "manual_transfermarkt_sell", seasonLabel: "S2", transferType: "buy", fromTeamId: null, toTeamId: "A", fee: 12, salary: 4, marketValue: 11, remainingContractLength: 2, happenedAt: "2026-11-02T10:00:00Z" },
      { id: "t2", playerId: "p2", playerName: "Zwei", seasonId: "season-2", matchdayId: null, phase: "draft", source: "x", seasonLabel: "S2", transferType: "sell", fromTeamId: "A", toTeamId: "B", fee: 9, buyoutCost: 2, netCashImpact: 7, salary: 3, marketValue: 10, remainingContractLength: 1, happenedAt: "2026-11-03T10:00:00Z" },
      { id: "t3", playerId: "p3", playerName: "Alt", seasonId: "season-1", transferType: "buy", fromTeamId: null, toTeamId: "A", fee: 5, salary: 2, marketValue: 5, remainingContractLength: 1, happenedAt: "2026-10-01T10:00:00Z", seasonLabel: "S1" },
      { id: "t4", playerId: "p4", playerName: "Fremd", seasonId: "season-2", transferType: "buy", fromTeamId: null, toTeamId: "B", fee: 30, salary: 5, marketValue: 30, remainingContractLength: 1, happenedAt: "2026-11-04T10:00:00Z", seasonLabel: "S2" },
    ],
  } as unknown as GameState;
}

describe("Transfers: nur die laufende Saison (Entscheidung 4)", () => {
  it("filtert auf Saison und Team, neueste zuerst, Spieltag aus der Kennung", () => {
    const z = transferZeilen(spiel(), "A");
    expect(z.map((x) => x.id)).toEqual(["t2", "t1"]);
    expect(z[1]!.spieltag).toBe(3);
    expect(z[0]!.spieltag).toBeNull();
    expect(z[0]!.art).toBe("abgang");
    expect(z[1]!.vonAn.text).toBe("Freier Markt");
    expect(z[0]!.vonAn.text).toBe("Beta");
  });

  it("die Bilanz summiert genau die gezeigten Zeilen (gezeigt = gebucht)", () => {
    const b = transferBilanz(transferZeilen(spiel(), "A"));
    expect(b.ausgaben).toBe(12);
    expect(b.einnahmen).toBe(7);
    expect(b.saldo).toBe(-5);
    expect(b.zugaenge).toBe(1);
    expect(b.abgaenge).toBe(1);
    expect(b.topKauf?.name).toBe("Eins");
    expect(b.topVerkauf?.name).toBe("Zwei");
  });

  it("Weg des Transfers in Worten", () => {
    expect(wegText("manual_transfermarkt_sell", "matchday")).toBe("Transfermarkt");
    expect(wegText("ai_lifecycle_season_review", null)).toBe("KI-Kauflauf");
    expect(wegText(null, "draft")).toBe("Draft");
  });
});

describe("Transfers: Farbskala im Liga-Vergleich (18.12.)", () => {
  const eintrag = (i: number, fee: number, salary: number, seasonId = "season-1") => ({
    id: `x${i}`, playerId: `p${i}`, seasonId, transferType: "buy", fromTeamId: null, toTeamId: "A", fee, salary,
  });
  it("braucht mindestens fünf Wechsel der laufenden Saison, sonst keine Farbe", () => {
    const wenig = { season: { id: "season-1" }, transferHistory: [1, 2, 3].map((i) => eintrag(i, i * 10, 5)) } as unknown as GameState;
    const k = transferFarbSkala(wenig);
    expect(k.abloeseHoch).toBeNull();
    expect(k.abloeseTief).toBeNull();
  });
  it("Kosten sind gedreht: niedrigste Ablöse und niedrigstes Gehalt liegen in der besten Stufe", () => {
    const eintraege = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => eintrag(i, i * 10, i)).concat([eintrag(99, 999, 99, "season-0")]);
    const k = transferFarbSkala({ season: { id: "season-1" }, transferHistory: eintraege } as unknown as GameState);
    expect(k.abloeseHoch).not.toBeNull();
    // Alte Saison zählt nicht ins Vergleichsfeld.
    expect(Math.max(...k.abloeseHoch!)).toBeLessThanOrEqual(100);
    // gedrehter Pool: die Grenzen sind negativ, die teuerste Ablöse (-100) liegt unter der untersten Grenze.
    expect(k.abloeseTief![0]).toBeLessThan(0);
    expect(-100).toBeLessThan(k.abloeseTief![0]);
    expect(k.gehaltTief![3]).toBeLessThan(0);
  });
});

describe("Schreibweise", () => {
  it("Saison deutsch aus der Kennung, Tausenderpunkt", () => {
    expect(saisonText("season-2", "Season 2")).toBe("Saison 2");
    expect(saisonText(null, "Vorsaison")).toBe("Vorsaison");
    expect(zahlTausend(7835.4)).toBe("7.835");
    expect(zahlTausend(120)).toBe("120");
  });
});

describe("Transfers: Zeitpunkt in Worten", () => {
  it("Fenster, Draft und Spieltag werden nicht verwechselt", () => {
    expect(zeitText({ spieltag: 1, phaseText: "manual_transfer_window", weg: "Transfermarkt" })).toBe("Fenster");
    expect(zeitText({ spieltag: null, phaseText: "draft", weg: "Draft" })).toBe("Draft");
    expect(zeitText({ spieltag: 7, phaseText: "matchday", weg: "Transfermarkt" })).toBe("ST 7");
    expect(zeitText({ spieltag: null, phaseText: "", weg: "Verlängerung" })).toBe("Vertragsende");
  });
});

describe("Liga-Übersicht: Sortierung, Rang 1 ist der beste", () => {
  const z = (teamId: string, patch: Partial<LigaZeile>): LigaZeile => ({
    teamId,
    name: teamId,
    liga: "liga1",
    platz: null,
    punkte: null,
    kaderRangLiga: null,
    kaderRangAlle: null,
    kasseExakt: null,
    kasseSpanne: null,
    kasseSort: 99,
    kaderMw: null,
    gehalt10: null,
    fans: null,
    stimmung: null,
    plaetze: null,
    auslastung: null,
    sponsor: null,
    manager: "KI",
    mensch: false,
    eigen: false,
    ...patch,
  });
  const zeilen = [z("C", { platz: 3, kaderRangLiga: 1, fans: 100 }), z("A", { platz: 1, kaderRangLiga: 3, fans: 300 }), z("B", { platz: 2, kaderRangLiga: 2, fans: null })];

  it("Platz und Kaderstärke: Rang 1 zuerst, auf- und absteigend", () => {
    expect(sortiereLiga(zeilen, "platz", "auf").map((x) => x.teamId)).toEqual(["A", "B", "C"]);
    expect(sortiereLiga(zeilen, "kader", "auf").map((x) => x.teamId)).toEqual(["C", "B", "A"]);
    expect(sortiereLiga(zeilen, "platz", "ab").map((x) => x.teamId)).toEqual(["C", "B", "A"]);
  });

  it("fehlende Werte stehen immer hinten, Gleichstand nach Name", () => {
    expect(sortiereLiga(zeilen, "fans", "ab").map((x) => x.teamId)).toEqual(["A", "C", "B"]);
    expect(sortiereLiga(zeilen, "fans", "auf").map((x) => x.teamId)).toEqual(["C", "A", "B"]);
    expect(sortiereLiga([z("Y", {}), z("X", {})], "punkte", "auf").map((x) => x.teamId)).toEqual(["X", "Y"]);
  });

  it("Kaderwert und Gehälter (Sprung von den Kopfkacheln): Kaderwert höchster zuerst, Gehalt günstigster zuerst, fehlende hinten", () => {
    const w = [z("A", { kaderMw: 200, gehaltSort: 55 }), z("B", { kaderMw: 300, gehaltSort: 35 }), z("C", { kaderMw: null, gehaltSort: null })];
    expect(sortiereLiga(w, "kaderwert", "ab").map((x) => x.teamId)).toEqual(["B", "A", "C"]);
    expect(sortiereLiga(w, "gehalt", "auf").map((x) => x.teamId)).toEqual(["B", "A", "C"]);
  });

  it("Rang absteigend: der höchste Wert ist Rang 1", () => {
    const r = rangAbsteigend([
      { teamId: "a", wert: 5 },
      { teamId: "b", wert: 50 },
      { teamId: "c", wert: -2 },
    ]);
    expect(r.get("b")).toBe(1);
    expect(r.get("a")).toBe(2);
    expect(r.get("c")).toBe(3);
  });
});

describe("Profil: Nebel und Wunsch-Achsen", () => {
  it("Vorstandsvertrauen fremder Teams nur grob, nie als Zahl", () => {
    expect(vertrauenGrob(8)).toBe("hoch");
    expect(vertrauenGrob(5)).toBe("mittel");
    expect(vertrauenGrob(2.5)).toBe("niedrig");
    expect(vertrauenGrob(null)).toBeNull();
  });

  it("Wunsch-Anteile der vier Achsen ergeben 100 Prozent (bis auf Rundung)", () => {
    const w = wunschAnteile({ pow: 10, spe: 30, men: 20, soc: 40 })!;
    expect(w).toEqual([10, 30, 20, 40]);
    expect(wunschAnteile({ pow: 0, spe: 0, men: 0, soc: 0 })).toBeNull();
    expect(wunschAnteile(null)).toBeNull();
  });
});
