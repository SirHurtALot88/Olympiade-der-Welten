/** Apron-Warnung beim Kauf (Chris 22.12.): Linie, Betrag in Cash, Zusagen und vorgemerkte Verkäufe. Rechnung aus `apron-service`. */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { apronKaufWarnung, apronKontext, apronWarnungAus, apronWarnungText } from "@/lib/market/apron-warnung";

/** Je Team zehn Verträge mit zusammen `gehalt`. Ohne Regel-Stempel gelten die Linien 1,2 und 1,4 mal Median, Faktor 1. */
function spielstand(gehaelter: Record<string, number>, extra: Record<string, unknown> = {}): GameState {
  return {
    season: { id: "season-1" },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "matchday-1" },
    players: [],
    teams: Object.keys(gehaelter).map((teamId) => ({ teamId, humanControlled: false })),
    rosters: Object.entries(gehaelter).flatMap(([teamId, summe]) =>
      Array.from({ length: 10 }, (_, i) => ({ id: `${teamId}-${i}`, teamId, playerId: `${teamId}-p${i}`, salary: summe / 10, negotiatedAnnualSalary: summe / 10 })),
    ),
    seasonState: { standings: {}, ...extra },
  } as unknown as GameState;
}

const liga = () => spielstand({ a: 100, b: 100, c: 100, d: 100 });

describe("Apron-Warnung", () => {
  it("schweigt, solange der Kauf unter der 1. Linie bleibt", () => {
    expect(apronKaufWarnung(liga(), "a", { playerId: "neu", gehalt: 20 })).toBeNull();
  });

  it("nennt beim Überschreiten die Linie, den Überschuss und die Abgabe", () => {
    const w = apronKaufWarnung(liga(), "a", { playerId: "neu", gehalt: 30 });
    expect(w).toMatchObject({ linie: 1, ueberschritten: true, ueber: 10, kosten: 8, ausgleichWeg: 0, ruht: false });
    expect(apronWarnungText(w!).titel).toBe("1st Apron wird überschritten");
    expect(apronWarnungText(w!).satz).toContain("8,0 C Cash");
  });

  it("rechnet über der 2. Linie mit beiden Sätzen", () => {
    expect(apronKaufWarnung(liga(), "a", { playerId: "neu", gehalt: 50 })).toMatchObject({ linie: 2, ueberschritten: true, ueber: 10, kosten: 32 });
  });

  it("sagt „zusätzlich“, wenn die Abgabe schon läuft, auch beim Sprung über die 2. Linie", () => {
    const w = apronKaufWarnung(spielstand({ a: 130, b: 100, c: 100, d: 100 }), "a", { playerId: "neu", gehalt: 20 })!;
    expect(w).toMatchObject({ linie: 2, ueberschritten: true, schonDarueber: true });
    expect(apronWarnungText(w).satz).toContain("Cash zusätzlich je Saison");
  });

  it("zählt den wegfallenden Ausgleich mit", () => {
    // b zahlt 0,8 × 20 + 1,6 × 60 = 112, geteilt auf drei Empfänger.
    const w = apronKaufWarnung(spielstand({ a: 100, b: 200, c: 100, d: 100 }), "a", { playerId: "neu", gehalt: 30 });
    expect(w!.ausgleichWeg).toBeCloseTo(37.33, 2);
    expect(w!.kosten).toBeCloseTo(45.33, 2);
  });

  it("zählt zugesagte Käufe und vorgemerkte Verkäufe mit", () => {
    const mitZusage = spielstand(
      { a: 100, b: 100, c: 100, d: 100 },
      { kaufVormerkungen: [{ id: "k", teamId: "a", playerId: "zugesagt", seasonId: "season-1", zusage: { gehalt: 30 } }] },
    );
    expect(apronKaufWarnung(mitZusage, "a", { playerId: "neu", gehalt: 5 })).toMatchObject({ ueberschritten: false, ueber: 15, kosten: 4 });
    expect(apronWarnungText(apronKaufWarnung(mitZusage, "a", { playerId: "neu", gehalt: 5 })!).satz).toContain("schon festen Wechseln");
    // Die Zusage für denselben Spieler zählt nicht doppelt.
    expect(apronKaufWarnung(mitZusage, "a", { playerId: "zugesagt", gehalt: 30 })).toMatchObject({ ueberschritten: true, ueber: 10 });
    const mitVerkauf = spielstand(
      { a: 110, b: 100, c: 100, d: 100 },
      { auslandsAngebotListe: [{ seasonId: "season-1", teamId: "a", playerId: "a-p0", status: "angenommen", betrag: 5 }] },
    );
    (mitVerkauf as { players: unknown[] }).players = [{ id: "a-p0", name: "Weg" }];
    expect(apronKaufWarnung(mitVerkauf, "a", { playerId: "neu", gehalt: 20 })).toBeNull();
  });

  it("zählt einen mit Klub und Spieler vereinbarten Kauf mit", () => {
    const mitAngebot = spielstand(
      { a: 100, b: 100, c: 100, d: 100 },
      { angebote: [{ seasonId: "season-1", kaeuferTeamId: "a", verkaeuferTeamId: "b", playerId: "b-p0", status: "angenommen", spieler: { phase: "einig", einig: { gehalt: 25 } } }] },
    );
    expect(apronKaufWarnung(mitAngebot, "a", { playerId: "neu", gehalt: 5 })).toMatchObject({ ueberschritten: false, ueber: 10 });
  });

  it("ersetzt bei der Verlängerung das alte Gehalt", () => {
    // Altes Gehalt 10, neues 40: 130 statt 100.
    expect(apronKaufWarnung(liga(), "a", { playerId: "a-p0", gehalt: 40 })).toMatchObject({ ueber: 10, kosten: 8 });
  });

  it("zeigt in einer ruhenden Saison die Abgabe einer normalen", () => {
    const kontext = { ...apronKontext(liga(), "a")!, faktor: 0.85 };
    const w = apronWarnungAus(kontext, 130)!;
    expect(w.ruht).toBe(true);
    expect(w.kosten).toBe(8);
    expect(apronWarnungText(w).satz).toContain("ruht die Abgabe");
  });

  it("deckelt wie die Abrechnung, sobald es einen Rang gibt", () => {
    const kontext = { ...apronKontext(liga(), "a")!, deckel: 5 };
    const w = apronWarnungAus(kontext, 130)!;
    expect(w.kosten).toBe(5);
    expect(apronWarnungText(w).satz).toContain("Deckel");
  });

  it("nennt Handgeld, weil es zur bemessenen Summe zählt", () => {
    const w = apronKaufWarnung(liga(), "a", { playerId: "neu", gehalt: 24, handgeldProJahr: 6 })!;
    expect(w).toMatchObject({ summe: 130, handgeldProJahr: 6, gedeckelt: false, kosten: 8 });
    expect(apronWarnungText(w).satz).toContain("davon 6,0 C Handgeld aus diesem Kauf");
  });

  it("nimmt im laufenden Draft die Prognose aus Picks und Restkassen statt des halb leeren Medians", () => {
    const draft = spielstand(
      { a: 4, b: 4, c: 4, d: 4 },
      {
        ligaDraft: {
          status: "laeuft",
          regeln: { maxPicksJeTeam: 16 },
          teams: Object.fromEntries(["a", "b", "c", "d"].map((id) => [id, { startKasse: 300, status: "aktiv" }])),
          verlauf: [],
        },
      },
    );
    const kontext = apronKontext(draft, "a")!;
    // Je Klub 4 C heute plus 6 offene Plätze: die Linie liegt weit über dem heutigen Median von 4 C.
    expect(kontext.linie1).toBeGreaterThan(60);
    expect(kontext.vorlaeufig).toBe(true);
    expect(apronKaufWarnung(draft, "a", { playerId: "neu", gehalt: 5 })).toBeNull();
  });
});
