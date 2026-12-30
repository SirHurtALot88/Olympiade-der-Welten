/** STARS_HALTEN (29.12., docs/regeln/stars-halten.md): Staffelung, Verstaerkung, Preisgrenze, Ausbau im Ausland. */
import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { gestaffelteLaufzeiten, kernRang, klubPreisGrenze, merkeStarNein, starVerkaeufe, verstaerkungAbMarktwert } from "@/lib/market/stars-halten";
import { ausbauJahr } from "@/lib/schatten/auslands-ausbau";
import { stempleStarsHalten, stempleStarsHaltenNeuesSpiel, starsHaltenFuer } from "@/lib/resolve/stars-halten";
import type { SchattenTeam } from "@/lib/schatten/schatten-typen";

function stand(opt: { alt?: boolean; kasse?: number; menschB?: boolean; laufzeiten?: number[]; mw?: number[] } = {}): GameState {
  const laufzeiten = opt.laufzeiten ?? [2, 2, 2, 3, 4, 5, 1, 1, 1];
  const mw = opt.mw ?? [60, 50, 30, 20, 18, 16, 14, 12, 10];
  return {
    season: { id: "season-1", matchdayIds: [] },
    players: mw.map((wert, i) => ({ id: `p${i}`, marketValue: wert })),
    rosters: mw.map((_, i) => ({ id: `r${i}`, teamId: "A-A", playerId: `p${i}`, contractLength: laufzeiten[i], salary: 5 })),
    teams: [{ teamId: "A-A", shortCode: "A-A", cash: opt.kasse ?? 100 }, { teamId: "B-B", shortCode: "B-B", cash: 10 }],
    teamIdentities: [],
    transferHistory: [],
    seasonState: {
      seasonId: "season-1",
      starsHalten: { seasonId: "season-1", wechsel: [{ ab: null, format: opt.alt ? "alt" : "neu" }], ...(opt.alt ? {} : { ursprung: "neu" }) },
      teamControlSettings: { "A-A": { teamId: "A-A", controlMode: "ai" }, "B-B": { teamId: "B-B", controlMode: opt.menschB ? "manual" : "ai" } },
    },
  } as unknown as GameState;
}

describe("Stars halten", () => {
  it("Kern sind die sechs wertvollsten", () => {
    expect(kernRang(stand(), "A-A", "p5")).toBe(6);
    expect(kernRang(stand(), "A-A", "p6")).toBeNull();
  });

  it("staffelt: ein Jahr mit zwei Stars wird gemieden, sonst zaehlt die Naehe zum Wunsch", () => {
    // Die anderen Stars laufen 2, 2, 3, 4, 5: die 2 ist voll.
    expect(gestaffelteLaufzeiten(stand(), "A-A", "p2", 2, 2, 5)[0]).toBe(3);
    expect(gestaffelteLaufzeiten(stand(), "A-A", "p2", 4, 3, 5)[0]).toBe(4);
    expect(gestaffelteLaufzeiten(stand({ alt: true }), "A-A", "p2", 2, 2, 5)).toEqual([2]);
  });

  it("zum Verkauf kommt nur, wer gefragt wurde und Nein sagte; hoechstens zwei je Klub und Saison", () => {
    const gs = stand();
    gs.seasonState.fruehVerlaengern = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] } as never;
    expect(starVerkaeufe(gs, "A-A")).toEqual([]);
    const drei = ["p0", "p1", "p2"].reduce((s, p) => merkeStarNein(s, "A-A", p), gs);
    expect(starVerkaeufe(drei, "A-A").map((v) => v.playerId)).toEqual(["p0", "p1"]);
    // Der erste ist verkauft: der Platz wird nicht frei.
    const verkauft = { ...drei, rosters: drei.rosters.filter((r) => r.playerId !== "p0") };
    expect(starVerkaeufe(merkeStarNein(verkauft, "A-A", "p2"), "A-A").map((v) => v.playerId)).toEqual(["p1"]);
  });

  it("delegierende Menschen: keine Staffelung, kein Vermerk", () => {
    const gs = stand({ menschB: true });
    const mensch = { ...gs, rosters: gs.rosters.map((r) => ({ ...r, teamId: "B-B" })) };
    expect(gestaffelteLaufzeiten(mensch, "B-B", "p2", 2, 2, 5)).toEqual([2]);
    expect(merkeStarNein(mensch, "B-B", "p2")).toBe(mensch);
  });

  it("Preisgrenze nur zwischen KI-Klubs: 1,3, Stars 1,5", () => {
    expect(klubPreisGrenze(stand(), "B-B", "A-A", "p2")).toBe(39);
    expect(klubPreisGrenze(stand(), "B-B", "A-A", "p0")).toBe(90);
    expect(klubPreisGrenze(stand({ menschB: true }), "B-B", "A-A", "p2")).toBe(Infinity);
    expect(klubPreisGrenze(stand({ alt: true }), "B-B", "A-A", "p2")).toBe(Infinity);
  });

  it("Verstaerkung sucht nur, wer mehr Kasse als ein Jahresgehalt hat; Massstab ist der achtbeste", () => {
    expect(verstaerkungAbMarktwert(stand(), "A-A")).toBe(12);
    expect(verstaerkungAbMarktwert(stand({ kasse: 30 }), "A-A")).toBeNull();
    expect(verstaerkungAbMarktwert(stand({ alt: true }), "A-A")).toBeNull();
  });

  it("Ausland baut nur mit Geld ueber einem Jahresgehalt", () => {
    const klub = (kasse: number) => ({ id: "X", k: "brumeval", kasse, spieler: Array.from({ length: 12 }, (_, i) => ({ p: `s${i}`, g: 10, e: 9 })) }) as unknown as SchattenTeam;
    expect(ausbauJahr(klub(120), 1, undefined, null, true).kasse).toBe(120);
    expect(ausbauJahr(klub(2000), 1, undefined, null, true).kasse).toBeGreaterThanOrEqual(120);
  });

  it("nur neue Spiele: Laden schaltet nie auf neu", () => {
    const leer = { ...stand(), seasonState: { seasonId: "season-1" } } as unknown as GameState;
    expect(starsHaltenFuer(stempleStarsHalten(leer))).toBe("alt");
    expect(starsHaltenFuer(stempleStarsHaltenNeuesSpiel(leer))).toBe("neu");
  });
});
