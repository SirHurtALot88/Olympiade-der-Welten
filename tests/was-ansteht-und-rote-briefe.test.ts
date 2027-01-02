/**
 * Chris, 02.01.: „Was ansteht“ auf Home, rote Briefe, Kennzahlen im Postfach als Filter.
 */
import { describe, expect, it } from "vitest";

import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { baueModell, passtZurKachel } from "@/lib/foundation/inbox-postfach";
import { istHaltenderBrief, istRoterBrief, markiereRoteBriefe } from "@/lib/foundation/inbox-rot";
import { baueWasAnsteht } from "@/lib/foundation/was-ansteht";

const meldung = (teil: Partial<GameInboxItem>): GameInboxItem => ({
  itemId: "x:1", saveId: "s1", seasonId: "season-1", teamId: "M-M", category: "warning", severity: "warning", title: "Titel", description: "",
  targetView: "inbox", targetParams: {}, status: "open", createdAt: "2027-01-02T00:00:00Z", source: "game_phase", ...teil,
});

const spielstand = (): GameState =>
  ({
    season: { id: "season-1", matchdayIds: ["md-1"] },
    matchdayState: { matchdayId: "md-1" },
    seasonState: { seasonId: "season-1", playerAvailabilityState: [{ playerId: "p1", injuryStatus: "injured" }] },
    players: [{ id: "p1", name: "Vera" }, { id: "p2", name: "Bo" }],
    rosters: [
      { teamId: "M-M", playerId: "p1", contractLength: 3 },
      { teamId: "M-M", playerId: "p2", contractLength: 1 },
    ],
  }) as unknown as GameState;

describe("Was ansteht", () => {
  it("nennt Verletzte und auslaufende Verträge mit Sprung, ohne eigenes Team nichts", () => {
    const liste = baueWasAnsteht(spielstand(), "M-M", []);
    expect(liste.map((e) => e.id)).toEqual(["verletzte", "vertraege"]);
    expect(liste[0]!.ziel).toEqual({ art: "spieler", playerId: "p1" });
    expect(baueWasAnsteht(spielstand(), null, [])).toEqual([]);
  });
  it("ein roter Brief steht rot unter Offene Post und springt zu genau diesem Brief", () => {
    const brief = meldung({ source: "ereignis", severity: "critical", targetParams: { rot: true } });
    const post = baueWasAnsteht(spielstand(), "M-M", [brief]).find((e) => e.id === "post");
    expect(post).toMatchObject({ rot: true, ziel: { art: "brief", item: brief } });
  });
});

describe("rote Briefe", () => {
  it("halten nur mit auslaufender Frist (critical) auf", () => {
    const rot = meldung({ targetParams: { rot: true } });
    expect(istRoterBrief(rot)).toBe(true);
    expect(istHaltenderBrief(rot)).toBe(false);
    expect(istHaltenderBrief({ ...rot, severity: "critical" })).toBe(true);
    expect(istRoterBrief({ ...rot, status: "done" })).toBe(false);
  });
});

describe("Kennzahl als Filter", () => {
  it("zeigt genau die Briefe, die die Kachel zählt", () => {
    const items = [meldung({ itemId: "a:1", severity: "critical", targetParams: { rot: true } }), meldung({ itemId: "b:1", severity: "info" })];
    const basis = { items, gelesen: new Set<string>(), ordner: "post", absender: "alle", sortierung: "dring", nurUngelesen: false } as const;
    const alles = baueModell({ ...basis });
    const ids = new Set(alles.alle.filter((e) => passtZurKachel(e, "haelt")).map((e) => e.item.itemId));
    expect(ids.size).toBe(alles.zaehler.haelt);
    expect(baueModell({ ...basis, nurIds: ids }).alle.map((e) => e.item.itemId)).toEqual(["a:1"]);
  });
});

describe("Meldungen über Spieler fremder Klubs sperren nie", () => {
  const stand = () =>
    ({
      season: { id: "season-1", matchdayIds: ["md-1"] },
      matchdayState: { matchdayId: "md-1" },
      seasonState: { seasonId: "season-1" },
      teams: [{ teamId: "M-M" }],
      players: [],
      rosters: [{ teamId: "M-M", playerId: "eigen" }],
    }) as unknown as GameState;
  const lauf = (teil: Partial<GameInboxItem>) => markiereRoteBriefe([meldung({ severity: "critical", ...teil })], stand())[0]!;

  it("ein Brief über einen verletzten Spieler eines Auslandsklubs ist nur Warnung", () => {
    expect(lauf({ source: "player_health_injury", playerId: "auslaender" }).severity).toBe("warning");
    expect(lauf({ source: "ereignis", playerId: "auslaender" }).severity).toBe("warning");
    expect(lauf({ source: "ausfall_pflicht", playerId: "auslaender" }).severity).toBe("warning");
  });
  it("eigene Spieler und die eigene offene Zusage halten weiter auf", () => {
    expect(lauf({ source: "player_health_injury", playerId: "eigen" }).severity).toBe("critical");
    expect(lauf({ source: "abschluss_bestaetigung", playerId: "auslaender" }).severity).toBe("critical");
  });
});
