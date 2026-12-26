import { describe, expect, it } from "vitest";
import {
  BEZIEHUNG_MAX_JE_SPIELER,
  bucheBeziehung,
  eintragVon,
  beziehungFuer,
  leereSpielerBeziehungen,
  verblasseSpielerBeziehungen,
  type SpielerBeziehungenStand,
} from "@/lib/beziehungen/spieler-beziehungen";
import { alltagsBetrag, imSelbenKader, staerksterBetrag, wachseZusammen, type GemeinsamerEinsatz } from "@/lib/beziehungen/zusammenwachsen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { gemeinsameEinsaetzeVon, menschenBeziehungen } from "@/lib/season/menschen/beziehungen";

const neutral = () => "neutral" as const;

describe("Zusammenwachsen: Rechnung", () => {
  it("je Spieltag nur das staerkste Erlebnis, bei Gleichstand das bessere", () => {
    expect(staerksterBetrag(["sieg", "niederlage"], "neutral")).toBe(3);
    expect(staerksterBetrag(["sieg", "niederlage"], "reibt-sich")).toBe(-2);
    expect(staerksterBetrag(["niederlage", "remis"], "neutral")).toBe(1);
    expect(staerksterBetrag(["sieg"], "passt")).toBe(6);
    expect(staerksterBetrag(["niederlage"], "passt")).toBe(-0.5);
  });

  it("ueber der Tragweite zaehlt ein Viertel, auch anteilig, ohne Deckel", () => {
    expect(alltagsBetrag(0, 3, "passt")).toBe(3);
    expect(alltagsBetrag(44, 3, "passt")).toBe(1.5);
    expect(alltagsBetrag(60, 3, "passt")).toBe(0.75);
    expect(alltagsBetrag(60, -0.25, "passt")).toBe(-0.25);
    expect(alltagsBetrag(-10, -0.5, "neutral")).toBe(-0.125);
    expect(alltagsBetrag(-20, -1, "reibt-sich")).toBe(-0.25);
    expect(alltagsBetrag(-20, 0.75, "reibt-sich")).toBe(0.75);
  });

  it("bucht beide Richtungen einmal je Spieltag, mit Zaehler und erster Saison", () => {
    const einsaetze: GemeinsamerEinsatz[] = [
      { teamId: "t1", spielerIds: ["a", "b"], ausgang: "sieg" },
      { teamId: "t1", spielerIds: ["a", "b"], ausgang: "niederlage" },
      { teamId: "t2", spielerIds: ["c", "d"], ausgang: "remis" },
    ];
    const eins = wachseZusammen(null, einsaetze, neutral, "season-1");
    expect(eintragVon(eins, "a", "b")).toEqual({ laufend: 3, narbe: 0, begegnet: true, seit: "season-1", gemeinsam: 2 });
    expect(eintragVon(eins, "b", "a")).toEqual(eintragVon(eins, "a", "b"));
    expect(beziehungFuer(eins, "c", "d")).toBe(1);
    // Keine Beziehung ueber die Teamgrenze.
    expect(eintragVon(eins, "a", "c")).toBeNull();
    const zwei = wachseZusammen(eins, einsaetze, neutral, "season-2");
    expect(eintragVon(zwei, "a", "b")).toMatchObject({ laufend: 6, seit: "season-1", gemeinsam: 4 });
  });

  it("jede Richtung wird an ihrem eigenen Stand gebremst", () => {
    const vorher = bucheBeziehung(null, "a", "b", { laufend: 30 });
    const stand = wachseZusammen(vorher, [{ teamId: "t1", spielerIds: ["a", "b"], ausgang: "sieg" }], neutral, "season-1");
    expect(beziehungFuer(stand, "a", "b")).toBe(30.75);
    expect(beziehungFuer(stand, "b", "a")).toBe(3);
  });

  it("Mitspieler zaehlen nicht zu den acht und wachsen alle weiter", () => {
    const ids = Array.from({ length: 14 }, (_, i) => `p${String(i).padStart(2, "0")}`);
    let stand: SpielerBeziehungenStand = leereSpielerBeziehungen();
    for (let i = 0; i < 8; i += 1) stand = bucheBeziehung(stand, "p00", `lore${i}`, { laufend: 25, narbe: 20 });
    for (let tag = 0; tag < 3; tag += 1) stand = wachseZusammen(stand, [{ teamId: "t1", spielerIds: ids, ausgang: "sieg" }], neutral, "season-1");
    expect(Object.keys(stand.von.p00)).toHaveLength(8 + 13);
    expect(beziehungFuer(stand, "p00", "p13")).toBe(9);
    // Ein Ereignis mit einem Fremden verdraengt nur Fremde, nie Mitspieler.
    stand = bucheBeziehung(stand, "p00", "fremder", { laufend: -12 });
    const nichtMit = Object.values(stand.von.p00).filter((e) => !e.gemeinsam);
    expect(nichtMit).toHaveLength(BEZIEHUNG_MAX_JE_SPIELER);
    expect(Object.keys(stand.von.p00).filter((id) => ids.includes(id))).toHaveLength(13);
  });

  it("Saisonwechsel: Mitspieler bleiben unter der Schwelle stehen, andere nicht", () => {
    let stand = wachseZusammen(null, [{ teamId: "t1", spielerIds: ["a", "b"], ausgang: "sieg" }], neutral, "season-1");
    stand = bucheBeziehung(stand, "a", "weg", { laufend: 4 });
    const danach = verblasseSpielerBeziehungen(stand, (x, y) => [x, y].every((id) => id === "a" || id === "b"));
    expect(eintragVon(danach, "a", "b")).toEqual({ laufend: 2.55, narbe: 0, seit: "season-1", gemeinsam: 1 });
    expect(eintragVon(danach, "a", "weg")).toBeNull();
    expect(eintragVon(verblasseSpielerBeziehungen(stand), "a", "b")).toBeNull();
  });
});

function spielstand(teile: string[], beziehungenRegel: "neu" | "alt" = "neu") {
  const zeile = (teamId: string, side: "d1" | "d2", teamPoints: number) => ({
    matchdayResultId: "r1", teamId, disciplineSide: side, disciplineId: side, resolutionSource: "pps_duell", teamPoints,
  });
  const einsatz = (teamId: string, side: "d1" | "d2", playerId: string) => ({ matchdayResultId: "r1", teamId, disciplineSide: side, playerId });
  return {
    season: { id: "season-1" },
    players: ["a", "b", "c", "d"].map((id) => ({ id, name: id, attributes: {}, traits: [] })),
    rosters: [{ playerId: "a", teamId: "t1" }, { playerId: "b", teamId: "t1" }, { playerId: "c", teamId: "t2" }],
    seasonState: {
      seasonId: "season-1",
      menschenRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile },
      spielerBeziehungenRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: beziehungenRegel }] },
      spielerBeziehungen: { version: 1, von: {} },
      matchdayResults: [{ id: "r1", seasonId: "season-1", matchdayId: "md-1", status: "preview_applied" }],
      disciplineResults: [zeile("t1", "d1", 3), zeile("t1", "d2", 0), zeile("t2", "d1", 0)],
      playerDisciplinePerformances: [
        einsatz("t1", "d1", "a"), einsatz("t1", "d1", "b"), einsatz("t1", "d2", "a"), einsatz("t1", "d2", "b"),
        einsatz("t2", "d1", "c"), einsatz("t2", "d1", "d"),
      ],
    },
  } as unknown as GameState;
}

const kontext = { saveId: "s", matchdayId: "md-1", gewertet: 1, naechster: 2 };

describe("Zusammenwachsen: Schritt nach dem Spieltag", () => {
  it("liest Aufstellung und Ausgang aus den gebuchten Zeilen", () => {
    expect(gemeinsameEinsaetzeVon(spielstand(["beziehungen"]), "md-1")).toEqual([
      { teamId: "t1", spielerIds: ["a", "b"], ausgang: "sieg" },
      { teamId: "t1", spielerIds: ["a", "b"], ausgang: "niederlage" },
      { teamId: "t2", spielerIds: ["c", "d"], ausgang: "niederlage" },
    ]);
  });

  it("bucht mit Teil und Regel", () => {
    const danach = menschenBeziehungen(spielstand(["beziehungen"]), kontext);
    expect(eintragVon(danach.seasonState.spielerBeziehungen, "a", "b")?.gemeinsam).toBe(2);
    expect(eintragVon(danach.seasonState.spielerBeziehungen, "c", "d")?.gemeinsam).toBe(1);
  });

  it("ohne Teil oder ohne Beziehungs-Regel: dieselbe Referenz", () => {
    const ohne = spielstand([]);
    expect(menschenBeziehungen(ohne, kontext)).toBe(ohne);
    const alt = spielstand(["beziehungen"], "alt");
    expect(menschenBeziehungen(alt, kontext)).toBe(alt);
  });

  it("die Ausnahme beim Saisonwechsel gilt nur im selben Kader", () => {
    const behalte = imSelbenKader(spielstand(["beziehungen"]).rosters);
    expect(behalte("a", "b")).toBe(true);
    expect(behalte("a", "c")).toBe(false);
    expect(behalte("x", "y")).toBe(false);
  });
});
