import { beforeEach, describe, expect, it, vi } from "vitest";

const interesse = vi.hoisted(() => ({ fuer: new Map<string, Array<{ teamId: string; zb: number }>>(), laeufe: 0 }));
const handschlag = vi.hoisted(() => ({ ids: new Set<string>() }));

vi.mock("@/lib/ai/kaeufer-gebot", () => ({ vermittlerKaeufer: () => { interesse.laeufe += 1; return interesse.fuer; } }));
vi.mock("@/lib/schatten/auslands-angebote", () => ({ sucheAuslandsKaeufer: () => new Map() }));
vi.mock("@/lib/market/ueberschuss-kauf", () => ({ ersatzAuchInsAusland: () => false }));
vi.mock("@/lib/ai/ki-tausch", () => ({ tauschKandidaten: () => [] }));
vi.mock("@/lib/ai/ki-merkliste", () => ({ istKiTeam: () => true }));
vi.mock("@/lib/ai/organic-squad/types", () => ({ rosterMaxFuer: () => 3 }));
vi.mock("@/lib/resolve/kader-regel", () => ({ MINDESTKADER: 12, kaderPlusFuer: () => 0 }));
vi.mock("@/lib/market/handschlag", () => ({ handschlagFuer: (_g: unknown, id: string) => (handschlag.ids.has(id) ? {} : null) }));
vi.mock("@/lib/marktwert/marktwert-spielstand", () => ({ marktwertFuer: () => 10 }));

import { abnehmerVorschau, mitFreiemPlatz } from "@/lib/ai/ki-tausch-abnehmer";

// Höchstkader 3: C hat einen Platz frei, D ist voll.
const g = {
  teams: [],
  players: [],
  rosters: [
    { teamId: "C", playerId: "c1" }, { teamId: "C", playerId: "c2" },
    { teamId: "D", playerId: "d1" }, { teamId: "D", playerId: "d2" }, { teamId: "D", playerId: "d3" },
  ],
} as never;

describe("Abnehmer für den Rückspieler", () => {
  beforeEach(() => {
    interesse.laeufe = 0;
    handschlag.ids.clear();
    interesse.fuer = new Map([["p1", [{ teamId: "D", zb: 9 }, { teamId: "C", zb: 8 }]], ["p2", [{ teamId: "C", zb: 8 }]], ["p3", [{ teamId: "D", zb: 8 }]]]);
  });

  it("zählt nur Klubs mit freiem Platz und nie Käufer oder Verkäufer des Ziels", () => {
    expect(mitFreiemPlatz(g, interesse.fuer.get("p1")!, ["K", "V"]).map((i) => i.teamId)).toEqual(["C"]);
    expect(mitFreiemPlatz(g, interesse.fuer.get("p1")!, ["C", "V"])).toEqual([]);
  });
  it("kein Abnehmer heißt kein Angebot: alle Interessenten voll oder niemand will ihn", () => {
    const vorschau = abnehmerVorschau(g, null);
    expect(vorschau.finde("p3", "K", "V")).toBeNull();
    expect(vorschau.finde("niemand", "K", "V")).toBeNull();
  });
  it("ein freier Platz trägt nur EIN Geschäft; überboten wird er wieder frei", () => {
    const vorschau = abnehmerVorschau(g, null);
    expect(vorschau.finde("p1", "K", "V")).toBe("C");
    vorschau.belege("C", 1);
    expect(vorschau.finde("p2", "K", "V")).toBeNull();
    vorschau.belege("C", -1);
    expect(vorschau.finde("p2", "K", "V")).toBe("C");
    expect(interesse.laeufe).toBe(1);
  });
  it("ein schon zugesagter Spieler ist kein Rückspieler", () => {
    handschlag.ids.add("p1");
    expect(abnehmerVorschau(g, null).finde("p1", "K", "V")).toBeNull();
  });
});
