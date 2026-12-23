import { beforeEach, describe, expect, it, vi } from "vitest";

const alter = new Map<string, number>();
vi.mock("@/lib/alter/lebenslauf", () => ({ alterVonSpieler: (_gs: unknown, id: string) => alter.get(id) ?? null }));

import { entwicklungsplaetzeSchalter, stempleEntwicklungsplaetze } from "@/lib/resolve/entwicklungsplaetze";
import {
  darfAufEntwicklungsplatz,
  entwicklungsGehaltFuerApron,
  entwicklungsKaderVon,
  kaderVollFuerKauf,
} from "@/lib/foundation/entwicklungsplaetze-kader";
import { entwicklungsWuensche, freieJungeSpieler } from "@/lib/ai/ki-entwicklungsplaetze";

const TEAM = "t1";
const NORMAL = 14; // ohne Kader-Regel-Stempel (Basis 14)

function bauen(kader: Array<{ id: string; alter: number; mw: number }>, frei: Array<{ id: string; alter: number; mw: number }> = [], format: "neu" | "alt" = "neu") {
  alter.clear();
  for (const s of [...kader, ...frei]) alter.set(s.id, s.alter);
  const gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1"] },
    seasonState: { seasonId: "season-1", entwicklungsplaetze: { seasonId: "season-1", wechsel: [{ ab: null, format }] } },
    teams: [{ teamId: TEAM, rosterLimit: NORMAL }],
    teamIdentities: [{ teamId: TEAM, playerOpt: 12, playerMin: 10 }],
    players: [...kader, ...frei].map((s) => ({ id: s.id, marketValue: s.mw })),
    playerPotential: [],
    rosters: kader.map((s) => ({ teamId: TEAM, playerId: s.id, salary: 10 })),
  };
  return gs as never;
}

function alleAlt(n: number, alterWert = 28) {
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, alter: alterWert, mw: 50 + i }));
}

describe("entwicklungsplaetze: Kader aus Sicht der Regel", () => {
  beforeEach(() => {
    delete process.env.OLY_ENTWICKLUNGSPLAETZE;
  });

  it("unter dem Normalmaximum gibt es keine belegten Entwicklungsplaetze", () => {
    const k = entwicklungsKaderVon(bauen(alleAlt(12)), TEAM);
    expect(k).toMatchObject({ normalMax: NORMAL, plaetze: 2, belegtIds: [], ueberMax: 0 });
  });

  it("Spieler ueber dem Normalmaximum: die jungen mit dem kleinsten Marktwert sind Entwicklungsspieler", () => {
    const kader = [...alleAlt(NORMAL), { id: "j1", alter: 20, mw: 30 }, { id: "j2", alter: 22, mw: 10 }];
    const k = entwicklungsKaderVon(bauen(kader), TEAM);
    expect(k.belegtIds.sort()).toEqual(["j1", "j2"]);
    expect(k.ueberMax).toBe(0);
    expect(k.frei).toBe(0);
  });

  it("Kauf: ab Normalmaximum nur Spieler bis 23, hoechstens bis 16 (14 + 2), danach gesperrt", () => {
    const gs = bauen(alleAlt(NORMAL), [{ id: "jung", alter: 21, mw: 5 }, { id: "alt", alter: 24, mw: 5 }]);
    expect(kaderVollFuerKauf(gs, TEAM, "jung", NORMAL, NORMAL)).toBe(false);
    expect(kaderVollFuerKauf(gs, TEAM, "alt", NORMAL, NORMAL)).toBe(true);
    expect(kaderVollFuerKauf(gs, TEAM, "alt", NORMAL - 1, NORMAL)).toBe(false);
    const voll = bauen([...alleAlt(NORMAL), { id: "j1", alter: 20, mw: 3 }, { id: "j2", alter: 20, mw: 4 }], [{ id: "jung", alter: 21, mw: 5 }]);
    expect(darfAufEntwicklungsplatz(voll, TEAM, "jung")).toBe(false);
  });

  it("zugesagte Zugaenge zaehlen mit: ueber 16 gibt es auch fuer junge Spieler keinen Platz (Generalprobe 23.12.: 19 statt 18)", () => {
    // Kader 15 plus eine bezahlte, noch nicht gebuchte Zusage: mit dem Kauf waeren es 17 > 14 + 2.
    const gs = bauen([...alleAlt(NORMAL), { id: "j1", alter: 20, mw: 3 }], [{ id: "jung", alter: 21, mw: 5 }]);
    expect(kaderVollFuerKauf(gs, TEAM, "jung", NORMAL + 1, NORMAL)).toBe(false);
    expect(kaderVollFuerKauf(gs, TEAM, "jung", NORMAL + 2, NORMAL)).toBe(true);
  });

  it("Rueckweg alt: keine Ausnahme, keine Entwicklungsplaetze", () => {
    const gs = bauen(alleAlt(NORMAL), [{ id: "jung", alter: 21, mw: 5 }], "alt");
    expect(entwicklungsKaderVon(gs, TEAM).plaetze).toBe(0);
    expect(kaderVollFuerKauf(gs, TEAM, "jung", NORMAL, NORMAL)).toBe(true);
  });

  it("Apron: nur das Gehalt der Entwicklungsspieler wird abgezogen", () => {
    const kader = [...alleAlt(NORMAL), { id: "j1", alter: 20, mw: 30 }];
    const gs = bauen(kader);
    expect(entwicklungsGehaltFuerApron(gs, TEAM)).toBeGreaterThanOrEqual(0);
    expect(entwicklungsKaderVon(gs, TEAM).belegtIds).toEqual(["j1"]);
    expect(entwicklungsGehaltFuerApron(bauen(alleAlt(NORMAL)), TEAM)).toBe(0);
  });

  it("Stempel: Schalter und Manager-Spielstand", () => {
    expect(entwicklungsplaetzeSchalter()).toBe("neu");
    expect(stempleEntwicklungsplaetze({ scenarioMeta: { gameMode: "battle" }, season: { id: "season-1", matchdayIds: [] }, seasonState: { seasonId: "season-1" } } as never).seasonState.entwicklungsplaetze).toBeTruthy();
  });
});

describe("entwicklungsplaetze: KI-Wunsch", () => {
  it("nur junge freie Spieler, bestes Verhaeltnis Potenzial zu Marktwert zuerst", () => {
    const gs = bauen(alleAlt(12), [
      { id: "a", alter: 19, mw: 5 },
      { id: "b", alter: 30, mw: 1 },
      { id: "c", alter: 22, mw: 40 },
    ]);
    (gs as unknown as { playerPotential: unknown[] }).playerPotential = ["a", "b", "c"].map((playerId) => ({ playerId, potentialBand: "mid", hiddenPotentialScore: 60 }));
    const liste = freieJungeSpieler(gs, new Set(gs.rosters.map((r) => r.playerId)));
    expect(liste.map((k) => k.playerId)).toEqual(["a", "c"]);
  });

  it("Team unter Kaderziel will keinen Entwicklungsspieler, Team am Ziel mit Lust schon (deterministisch)", () => {
    const frei = Array.from({ length: 60 }, (_, i) => ({ id: `f${i}`, alter: 19, mw: 5 + i }));
    const unter = bauen(alleAlt(9), frei);
    expect(entwicklungsWuensche(unter, TEAM, freieJungeSpieler(unter, new Set(unter.rosters.map((r) => r.playerId))), 0)).toEqual([]);
    let gewollt = 0;
    for (let i = 0; i < 40; i += 1) {
      const gs = bauen(alleAlt(13), frei) as { season: { id: string } };
      gs.season.id = `season-${i}`;
      (gs as unknown as { playerPotential: unknown[] }).playerPotential = frei.map((f) => ({ playerId: f.id, potentialBand: "mid", hiddenPotentialScore: 60 }));
      const liste = freieJungeSpieler(gs as never, new Set((gs as never as { rosters: Array<{ playerId: string }> }).rosters.map((r) => r.playerId)));
      const w1 = entwicklungsWuensche(gs as never, TEAM, liste, 0);
      expect(entwicklungsWuensche(gs as never, TEAM, liste, 0)).toEqual(w1);
      if (w1.length > 0) gewollt += 1;
    }
    expect(gewollt).toBeGreaterThan(10);
    expect(gewollt).toBeLessThan(40);
  });
});
