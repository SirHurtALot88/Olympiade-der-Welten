import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { buildArenaTeam } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import { stempleSpielerBeziehungenRegel } from "@/lib/resolve/spieler-beziehungen-regel";

// BEZIEHUNGEN (B3b, 15.12.): der Kader bekommt `bz` (Name -> Wert ab Rivale/Freund) NUR, wenn die Regel gilt und es solche Beziehungen gibt; sonst ist er Byte fuer Byte der alte.
const SHEET = { power: 50, health: 50, stamina: 50, intelligence: 50, awareness: 50, determination: 50, speed: 50, dexterity: 50, charisma: 50, will: 50, spirit: 50, torment: 50 };
const spieler = (id: string, name: string) => ({
  id, name, className: "Krieger", race: "Mensch", subclasses: [], traitsPositive: [], traitsNegative: [], disciplineRatings: { "time-trial": 50 }, attributeSheetStats: SHEET,
});
function stand(mitBeziehungen: boolean) {
  const gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      spielerBeziehungen: mitBeziehungen
        ? { version: 1, von: { a: { b: { laufend: 20, narbe: 40 }, c: { laufend: -40, narbe: 0 }, d: { laufend: 12, narbe: 0 } }, b: { a: { laufend: 20, narbe: 40 } } }, gebucht: [] }
        : null,
    },
    players: [spieler("a", "Anna"), spieler("b", "Bert"), spieler("c", "Cora"), spieler("d", "Dirk")],
    rosters: [{ teamId: "T1", playerId: "a" }, { teamId: "T1", playerId: "d" }, { teamId: "T2", playerId: "b" }, { teamId: "T2", playerId: "c" }],
    teams: [],
  };
  return gs as never;
}

describe("Arena-Kader: Beziehungen (bz)", () => {
  const gemerkt = process.env.OLY_SPIELER_BEZIEHUNGEN;
  beforeEach(() => { delete process.env.OLY_SPIELER_BEZIEHUNGEN; });
  afterEach(() => { if (gemerkt === undefined) delete process.env.OLY_SPIELER_BEZIEHUNGEN; else process.env.OLY_SPIELER_BEZIEHUNGEN = gemerkt; });

  it("Regel gilt: nur Beziehungen ab Rivale/Freund (|Wert| >= 30), mit Namen der Partner", () => {
    const gs = stempleSpielerBeziehungenRegel(stand(true) as never);
    const t1 = buildArenaTeam(gs, "T1");
    const anna = t1.find((s) => s.id === "a")!;
    expect(anna.bz).toEqual({ Bert: 60, Cora: -40 });   // Dirk (12) liegt unter der Schwelle
    expect(t1.find((s) => s.id === "d")!).not.toHaveProperty("bz");
    expect(buildArenaTeam(gs, "T2").find((s) => s.id === "b")!.bz).toEqual({ Anna: 60 });
  });

  it("Regel aus (Server-Standard) oder Notbremse: kein bz, der Kader ist der alte", () => {
    process.env.OLY_SPIELER_BEZIEHUNGEN = "alt";
    const alt = stempleSpielerBeziehungenRegel(stand(true) as never);
    for (const s of buildArenaTeam(alt, "T1")) expect(s).not.toHaveProperty("bz");
    process.env.OLY_SPIELER_BEZIEHUNGEN = "aus-sofort";
    const neu = stempleSpielerBeziehungenRegel(stand(true) as never);
    for (const s of buildArenaTeam(neu, "T1")) expect(s).not.toHaveProperty("bz");
  });

  it("ohne gespeicherte Beziehungen: kein bz, auch bei gueltiger Regel; Kader gleich dem ohne Stempel", () => {
    const gs = stempleSpielerBeziehungenRegel(stand(false) as never);
    const mit = buildArenaTeam(gs, "T1");
    for (const s of mit) expect(s).not.toHaveProperty("bz");
    expect(JSON.stringify(mit)).toBe(JSON.stringify(buildArenaTeam(stand(false), "T1")));
  });
});
