import { describe, expect, it } from "vitest";

import { baueWarum, type WarumSeite } from "@/lib/foundation/battle-arena/arena-warum";
import { baueWarumDaten, zerlegungJeTeam } from "@/lib/foundation/battle-arena/arena-warum-daten";
import type { WarumSpieler } from "@/lib/foundation/battle-arena/arena-warum-daten";
import { baueErgebnisTeilePps, schliesseErgebnisTeile, type ErgebnisTeile } from "@/lib/resolve/ergebnis-teile";

const teile = (p: Partial<ErgebnisTeile> & { staerke: number; gesamt: number }): ErgebnisTeile =>
  schliesseErgebnisTeile({ quelle: "arena", form: 0, karte: 0, moral: 0, kapitaen: 0, verletzung: 0, ermuedung: 0, rolle: 0, ...p });

const exakt = (...werte: number[]): WarumSpieler[] => werte.map((v, i) => ({ playerId: `p${i}`, name: `S${i}`, eignung: { von: v, bis: v, exakt: true } }));
const grob = (von: number, n: number): WarumSpieler[] => Array.from({ length: n }, (_, i) => ({ playerId: `g${i}`, name: `G${i}`, eignung: { von, bis: von + 10, exakt: false } }));

const seite = (id: string, t: ErgebnisTeile | null, spieler: WarumSpieler[], alt: WarumSeite["daten"]["alt"] = null): WarumSeite => ({
  teamId: id,
  name: id === "ich" ? "Well Done" : "Crownless Kings",
  kurz: id === "ich" ? "W-D" : "C-K",
  daten: { teamId: id, teile: t, alt, karten: [], kapitaen: null, spieler },
  spieler,
});

describe("baueWarum", () => {
  it("Sieg mit stärkerer Aufstellung: Stärke zuerst und als Grund genannt", () => {
    const d = baueWarum({
      links: seite("ich", teile({ staerke: 160, form: 15, gesamt: 185 }), exakt(70, 50, 40)),
      rechts: seite("geg", teile({ staerke: 110, form: -5, gesamt: 100 }), grob(30, 3)),
      ich: "links",
      ausgang: "links",
      disziplin: "Schach",
    })!;
    expect(d.kopf).toBe("Darum hast du gewonnen");
    expect(d.zeilen[0]!.id).toBe("staerke");
    expect(d.satz).toContain("stärker besetzt");
  });

  it("Niederlage trotz stärkerer Aufstellung: sagt, dass man vorn lag und im Spiel verloren hat", () => {
    const d = baueWarum({
      links: seite("ich", teile({ staerke: 160, gesamt: 165 }), exakt(70, 50, 40)),
      rechts: seite("geg", teile({ staerke: 110, gesamt: 112 }), grob(30, 3)),
      ich: "links",
      ausgang: "rechts",
      disziplin: "Schach",
    })!;
    expect(d.kopf).toBe("Darum hast du verloren");
    expect(d.satz).toMatch(/^Du lagst vor dem Anpfiff vorn/);
    expect(d.satz).toContain("Verloren hast du es im Spiel selbst.");
  });

  it("Nebensatz verrät nichts über eine Spanne, deren Richtung offen ist", () => {
    const d = baueWarum({
      // eigene Stärke 100, Gegner nur als 90–120 bekannt (wahr: 110): kein „trotz stärkerer Aufstellung“
      links: seite("ich", teile({ staerke: 100, form: 30, gesamt: 130 }), exakt(40, 30, 30)),
      rechts: seite("geg", teile({ staerke: 110, form: -5, gesamt: 105 }), grob(30, 3)),
      ich: "links",
      ausgang: "links",
      disziplin: "Schach",
    })!;
    expect(d.satz).toBe("Form und Formkarten sprachen für dich.");
  });

  it("offener Gesamtvergleich unter Nebel: keine Aussage, wer stärker besetzt war", () => {
    const d = baueWarum({
      links: seite("ich", teile({ staerke: 160, gesamt: 149 }), exakt(80, 40, 40)),
      rechts: seite("geg", teile({ staerke: 145, gesamt: 140 }), grob(50, 3)),
      ich: "links",
      ausgang: "remis",
      disziplin: "Schach",
    })!;
    expect(d.satz).not.toContain("stärker");
    expect(d.satz).toContain("nah beieinander");
  });

  it("Außenseiter-Sieg: nennt, dass der Gegner vorn lag", () => {
    const d = baueWarum({
      links: seite("ich", teile({ staerke: 110, gesamt: 112 }), exakt(40, 40, 30)),
      rechts: seite("geg", teile({ staerke: 160, gesamt: 165 }), grob(50, 3)),
      ich: "links",
      ausgang: "links",
      disziplin: "Schach",
    })!;
    expect(d.satz).toContain("Crownless Kings lag vor dem Anpfiff vorn");
    expect(d.satz).toContain("Gedreht hast du es im Spiel selbst.");
  });

  it("gleich starke Teams: kein erfundener Grund", () => {
    const d = baueWarum({
      links: seite("ich", teile({ staerke: 100, gesamt: 101 }), exakt(50, 50)),
      rechts: seite("geg", teile({ staerke: 100, gesamt: 100 }), grob(50, 2)),
      ich: "links",
      ausgang: "remis",
      disziplin: "Schach",
    })!;
    expect(d.kopf).toBe("Darum unentschieden");
    expect(d.satz).toBe("Vor dem Anpfiff waren beide etwa gleich stark.");
  });

  it("Nebel: fremde Stärke und Team-Wert sind Spannen und verraten die genaue Eignung nicht", () => {
    const bauen = (stark: number) =>
      baueWarum({
        links: seite("ich", teile({ staerke: 150, gesamt: 150 }), exakt(50, 50, 50)),
        // zwei verschiedene wahre Summen in derselben Stufe
        rechts: seite("geg", teile({ staerke: stark, form: 3.3, gesamt: stark + 3.3 }), grob(30, 3)),
        ich: "links",
        ausgang: "links",
        disziplin: "Schach",
      })!;
    const a = bauen(96);
    const b = bauen(111);
    expect(a.zeilen.find((z) => z.id === "staerke")!.rechts).toBe("90–120");
    expect(a.summe.rechts).toBe("93–123");
    expect(JSON.stringify(a.zeilen)).toBe(JSON.stringify(b.zeilen));
    expect(JSON.stringify(a.summe)).toBe(JSON.stringify(b.summe));
  });

  it("älteres Spiel ohne gespeicherte Teile: nur Stärke, Form, Rest und Team-Wert, ohne erfundene Zahlen", () => {
    const d = baueWarum({
      links: seite("ich", null, exakt(60, 60), { staerke: 120, form: 8, gesamt: 135 }),
      rechts: seite("geg", null, grob(40, 2), { staerke: 100, form: -2, gesamt: 99 }),
      ich: "links",
      ausgang: "links",
      disziplin: "Schach",
    })!;
    expect(d.zeilen.map((z) => z.id).sort()).toEqual(["form", "rest", "staerke"]);
    expect(d.simulation).toBe(false);
  });

  it("fremdes Team ohne bekannte Aufstellung: lieber kein Reiter als eine genaue Zahl", () => {
    expect(
      baueWarum({
        links: seite("ich", teile({ staerke: 100, gesamt: 100 }), exakt(50, 50)),
        rechts: seite("geg", teile({ staerke: 100, gesamt: 100 }), []),
        ich: "links",
        ausgang: "links",
        disziplin: "Schach",
      }),
    ).toBeNull();
  });
});

describe("baueErgebnisTeilePps", () => {
  it("die Teile ergeben zusammen den Team-Wert", () => {
    const t = baueErgebnisTeilePps({
      eintraege: [
        { playerId: "a", baseDisciplineScore: 60, fatigueAdjustedScore: 55, injuryAdjustedScore: 55, moraleAdjustedScore: 57, formMultiplierPunkte: 3, formSystematisch: 5, formShare: 4.6, slotRoleShare: 2 },
      ],
      staerke: 60,
      kapitaen: 0,
      gesamt: 66,
      mitSpielern: true,
    });
    const summe = t.staerke + t.form + t.karte + t.moral + t.kapitaen + t.verletzung + t.ermuedung + t.rolle + t.uebrige;
    expect(Math.abs(summe - t.gesamt)).toBeLessThan(0.35);
    expect([t.ermuedung, t.moral, t.karte, t.rolle]).toEqual([-5, 2, 2, 2]);
  });
});

describe("Warum: gebuchte Werte statt Schätzung", () => {
  const zeile = (teamId: string, extra: Record<string, unknown>) => ({
    teamId,
    disciplineId: "basketball",
    disciplineSide: "d1",
    matchdayResultId: "matchday-result__s1__matchday-5",
    baseScore: 100,
    formModifier: -4.7,
    totalScore: 192.8,
    resolutionSource: "arena",
    ...extra,
  });
  const teile = { quelle: "arena", staerke: 206.2, form: -0.9, karte: -8, moral: 1, kapitaen: 2, verletzung: 0, ermuedung: 0, rolle: 13.2, uebrige: 0, gesamt: 213.5 };
  const gameState = {
    season: { id: "s1" },
    players: [{ id: "p1", name: "Ada" }],
    seasonState: {
      disciplineResults: [zeile("A", { teile }), zeile("B", {})],
      lineupDrafts: [{ teamId: "A", matchdayId: "matchday-5", entries: [{ playerId: "p1", disciplineSide: "d1", isCaptain: true }] }],
    },
  } as never;

  it("zeigt bei Spielen aus der Simulation ohne Zerlegung keine geschätzten Summen", () => {
    const daten = baueWarumDaten({ gameState, preview: null, matchdayId: "matchday-5", disciplineId: "basketball", teamIds: ["A", "B"] });
    expect(daten.A?.teile?.gesamt).toBe(213.5);
    expect(daten.B?.teile).toBeNull();
    expect(daten.B?.alt).toBeNull();
  });

  it("liefert Karte, Form und Kapitän einzeln aus der Buchung", () => {
    const je = zerlegungJeTeam({ gameState, preview: null, matchdayId: "matchday-5", disciplineId: "basketball" });
    expect(je.get("A")).toMatchObject({ kapitaen: "Ada", teile: { karte: -8, form: -0.9, kapitaen: 2 } });
    expect(je.get("B")?.teile).toBeNull();
  });
});
