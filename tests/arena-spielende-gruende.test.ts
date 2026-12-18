import { describe, expect, it } from "vitest";

import { baueArenaHudKontext } from "@/lib/foundation/battle-arena/arena-hud-kontext";
import { baueGruende, gegnerVergleichFuer, grundRohAusEintrag } from "@/lib/foundation/battle-arena/arena-spielende-gruende";

// Gruende je Spieler auf der Ergebnisseite (18.12.): reine Anzeige aus Feldern der Vorschau, keine neue Rechnung.
describe("grundRohAusEintrag", () => {
  it("ohne Besonderheit kein Eintrag", () => {
    expect(grundRohAusEintrag({ injuryApplied: false, isCaptain: false, finalPlayerScore: 50 })).toBeNull();
  });
  it("Verletzung und Kapitaen kommen direkt aus der Einsatzliste", () => {
    expect(grundRohAusEintrag({ injuryApplied: true, isCaptain: true, captainBonus: 2.4, finalPlayerScore: 40 })).toMatchObject({ verletzt: true, kapitaen: 2.4 });
  });
  it("Form in Prozent auf den Wert ohne Form", () => {
    const r = grundRohAusEintrag({ formSystematisch: -4, finalPlayerScore: 46 });
    expect(r?.formPct).toBeCloseTo(-8, 5);
  });
  it("Kapitaen ohne Zuschlagszahl zaehlt nicht", () => {
    expect(grundRohAusEintrag({ isCaptain: true, captainBonus: null, finalPlayerScore: 40 })).toBeNull();
  });
});

describe("baueGruende", () => {
  it("Verletzung zuerst, rot, mit Erklaerung", () => {
    const l = baueGruende({ verletzt: true, kapitaen: null, formPct: null, rollePct: null });
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ id: "verletzt", ton: "minus", text: "Verletzt \u221250 %" });
    expect(l[0]!.titel).toContain("50 %");
  });
  it("kleine Form- und Rollenwerte sind Rauschen und fehlen", () => {
    expect(baueGruende({ verletzt: false, kapitaen: null, formPct: 1.2, rollePct: -0.5 })).toEqual([]);
  });
  it("kalte Form rot, gute Form gruen, Kapitaen gruen", () => {
    const l = baueGruende({ verletzt: false, kapitaen: 1.5, formPct: -7.6, rollePct: 3 });
    expect(l.map((g) => [g.id, g.ton, g.text])).toEqual([
      ["form", "minus", "Form \u22128 %"],
      ["kapitaen", "plus", "Kapitän +1,5"],
      ["rolle", "plus", "Rolle +3 %"],
    ]);
  });
  it("Gegner staerker nur ab 8 Eignungspunkten", () => {
    expect(baueGruende(null, { eigen: 50, gegner: 55, namen: ["X"] })).toEqual([]);
    const stark = baueGruende(null, { eigen: 40, gegner: 61, namen: ["Toxic"] });
    expect(stark[0]).toMatchObject({ id: "gegner", ton: "minus", text: "Gegner stärker" });
    expect(stark[0]!.titel).toContain("Toxic");
    expect(baueGruende(null, { eigen: 60, gegner: 40, namen: ["Y"] })[0]).toMatchObject({ ton: "plus", text: "Gegner schwächer" });
  });
});

describe("gegnerVergleichFuer", () => {
  const ex = (m: number) => ({ mitte: m, exakt: true });
  const spieler = [
    { n: "A1", seite: 0 as const, nebel: ex(40) },
    { n: "B1", seite: 1 as const, nebel: ex(70) },
    { n: "B2", seite: 1 as const, nebel: ex(50) },
    { n: "B3", seite: 1 as const, nebel: { mitte: 55, exakt: false } },
  ];
  it("findet den Gegner aus dem Duell, beide Richtungen", () => {
    const duelle = [{ a: ["A1"], b: ["B1"] }];
    expect(gegnerVergleichFuer(spieler[0]!, spieler, duelle)).toEqual({ eigen: 40, gegner: 70, namen: ["B1"] });
    expect(gegnerVergleichFuer(spieler[1]!, spieler, duelle)).toEqual({ eigen: 70, gegner: 40, namen: ["A1"] });
  });
  it("mehrere Gegner: Mittel der Eignung", () => {
    expect(gegnerVergleichFuer(spieler[0]!, spieler, [{ a: ["A1"], b: ["B1", "B2"] }])).toEqual({ eigen: 40, gegner: 60, namen: ["B1", "B2"] });
  });
  it("Scouting-Nebel verraet nichts: verdeckter Gegner oder eigener Wert gibt null", () => {
    expect(gegnerVergleichFuer(spieler[0]!, spieler, [{ a: ["A1"], b: ["B3"] }])).toBeNull();
    expect(gegnerVergleichFuer({ n: "A1", seite: 0, nebel: { mitte: 40, exakt: false } }, spieler, [{ a: ["A1"], b: ["B1"] }])).toBeNull();
  });
  it("ohne Duell oder ohne Duell-Eintrag null", () => {
    expect(gegnerVergleichFuer(spieler[0]!, spieler, null)).toBeNull();
    expect(gegnerVergleichFuer(spieler[0]!, spieler, [{ a: ["Z"], b: ["B1"] }])).toBeNull();
  });
});

describe("Kontext traegt die Gruende je Spieler", () => {
  it("nur Spieler mit mindestens einem Grund, aus der Einsatzliste der Vorschau", () => {
    const preview = {
      disciplinePreviews: [
        {
          disciplineId: "tdm",
          teamResults: [
            { teamId: "A", entries: [{ playerId: "p1", pointsAwarded: 1, injuryApplied: true, isCaptain: false, finalPlayerScore: 20 }, { playerId: "p2", pointsAwarded: 2, injuryApplied: false, isCaptain: false, finalPlayerScore: 40 }] },
            { teamId: "B", entries: [{ playerId: "p3", pointsAwarded: 1, isCaptain: true, captainBonus: 3, finalPlayerScore: 44 }] },
          ],
        },
      ],
    };
    const k = baueArenaHudKontext({
      gameState: { teams: [], seasonState: { schedule: [], standings: {} }, season: { id: "s", currentMatchday: 1 } } as never,
      preview: preview as never,
      matchdayId: "matchday-1",
      disciplineId: "tdm",
      heimTeamId: "A",
      gastTeamId: "B",
      disziplinNr: 1,
      disziplinAnzahl: 2,
      danachName: null,
      bereitsGewertet: false,
    });
    expect(Object.keys(k.gruende ?? {}).sort()).toEqual(["p1", "p3"]);
    expect(k.gruende!.p1!.verletzt).toBe(true);
    expect(k.gruende!.p3!.kapitaen).toBe(3);
  });
});
