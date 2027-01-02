/**
 * MITGEBRACHTE BEKANNTE (Teil `bekannte`): Wechsel erkennen, alte Kameraden buchen, Saisons nur so weit wie gesehen,
 * der Neuzugang darf tippen, ohne den Teil passiert nichts.
 */
import { describe, expect, it } from "vitest";

import { fuehreBekannteFort, gemeinsameSaisons, zusammenSatz } from "@/lib/beziehungen/bekannte";
import { beziehungenAnzeigeFuer } from "@/lib/beziehungen/beziehungen-anzeige";
import { beziehungFuer, eintragVon, leereSpielerBeziehungen } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { menschenBekannte } from "@/lib/season/menschen/bekannte";

const kader = (paare: Array<[string, string]>) => paare.map(([teamId, playerId]) => ({ id: playerId, teamId, playerId }));

function stand(saison: number, rosters: Array<[string, string]>, vorher?: GameState, teile = ["beziehungen", "bekannte"]): GameState {
  const ids = ["n", "a", "b", "c", "z"];
  const seasonId = `season-${saison}`;
  const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  return {
    season: { id: seasonId, matchdayIds: ["md-1"] },
    teams: ["M", "K"].map((teamId) => ({ teamId, name: `Klub ${teamId}` })),
    players: ids.map((id) => ({ id, name: id, traitsPositive: [], traitsNegative: [] })),
    rosters: kader(rosters),
    seasonState: {
      ...(vorher?.seasonState ?? {}),
      seasonId,
      menschenRegel: { ...stempel, seasonId, teile },
      spielerBeziehungen: vorher?.seasonState.spielerBeziehungen ?? leereSpielerBeziehungen(),
    },
  } as unknown as GameState;
}

const eingabe = { spieltag: 1, klubName: (id: string) => `Klub ${id}`, passung: (_a: string, b: string) => (b === "c" ? -1 : b === "a" ? 2 : 1) };
const erstesJahr = () => fuehreBekannteFort(stand(1, [["K", "n"], ["K", "a"], ["K", "b"], ["K", "c"], ["K", "z"]]), eingabe);

describe("Mitgebrachte Bekannte", () => {
  it("der erste Blick zählt nie als Wechsel", () => {
    const s = erstesJahr();
    expect(s.seasonState.bekannte!.neu).toEqual([]);
    expect(s.seasonState.spielerBeziehungen!.von).toEqual({});
  });

  it("ein Wechsel bringt höchstens zwei passende Kameraden mit, mit den gesehenen Saisons", () => {
    const zwei = fuehreBekannteFort(stand(2, [["K", "n"], ["K", "a"], ["K", "b"], ["K", "c"], ["K", "z"]], erstesJahr()), eingabe);
    const drei = fuehreBekannteFort(stand(3, [["M", "n"], ["K", "a"], ["K", "b"], ["K", "c"], ["K", "z"]], zwei), eingabe);
    const netz = drei.seasonState.spielerBeziehungen!;
    expect(drei.seasonState.bekannte!.neu).toMatchObject([{ spielerId: "n", teamId: "M", bekannte: ["a", "b"] }]);
    expect(beziehungFuer(netz, "n", "a")).toBeGreaterThanOrEqual(10);
    expect(beziehungFuer(netz, "a", "n")).toBeGreaterThanOrEqual(10);
    expect(eintragVon(netz, "n", "a")!.zusammen).toEqual({ klubId: "K", klubName: "Klub K", saisons: 2 });
    expect(eintragVon(netz, "n", "c")).toBeNull();
    expect(zusammenSatz(eintragVon(netz, "n", "a")!.zusammen!)).toBe("Zwei Saisons zusammen bei Klub K.");
    const zeile = beziehungenAnzeigeFuer(drei, "n")!.freunde.find((z) => z.spielerId === "a")!;
    expect(zeile.zusammen).toEqual({ vorspann: "Zwei Saisons zusammen bei ", klubId: "K", klubName: "Klub K" });
  });

  it("wer nie gleichzeitig dort war, ist kein Kamerad", () => {
    expect(gemeinsameSaisons(["K", 1, 2], ["K", 3, 4])).toBe(0);
    expect(gemeinsameSaisons(["K", 1, 3], ["K", 2, 5])).toBe(2);
    expect(gemeinsameSaisons(["K", 1, 3], ["L", 1, 3])).toBe(0);
  });

  it("ohne den Teil „bekannte“ passiert nichts", () => {
    const s = stand(1, [["K", "n"]], undefined, ["beziehungen"]);
    expect(menschenBekannte(s, { saveId: "s", matchdayId: "md-1", gewertet: 1, naechster: null })).toBe(s);
  });
});
