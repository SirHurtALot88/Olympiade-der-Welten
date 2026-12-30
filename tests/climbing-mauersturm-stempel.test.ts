/** Mauersturm-Stempel (lib/resolve/climbing-mauersturm.ts): im Spiel aus, solange die Buehne fehlt; spaeter nur neue Spiele. */
import { afterEach, describe, expect, it } from "vitest";

import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  MAUERSTURM_BUEHNE_GEBAUT,
  climbingMauersturmFuer,
  climbingMauersturmUmschlag,
  stempleClimbingMauersturm,
  stempleClimbingMauersturmNeuesSpiel,
} from "@/lib/resolve/climbing-mauersturm";

const stand = (extra: Record<string, unknown> = {}) =>
  ({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "s1", matchdayIds: ["md1", "md2", "md3"] },
    seasonState: { seasonId: "s1", matchdayResults: [], ...extra },
  }) as never;
const gestempelt = () => stand({ climbingMauersturm: { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } });
type Mit = { seasonState: { climbingMauersturm?: { wechsel: { format: string }[]; ursprung?: string } } };

afterEach(() => {
  delete process.env.OLY_CLIMBING_MAUERSTURM;
});

describe("Mauersturm: im Spiel aus, solange die Buehne fehlt", () => {
  it("die Konstante steht auf false", () => expect(MAUERSTURM_BUEHNE_GEBAUT).toBe(false));
  it("auch ein gestempeltes Spiel und OLY_CLIMBING_MAUERSTURM=neu schalten es nicht ein", () => {
    process.env.OLY_CLIMBING_MAUERSTURM = "neu";
    expect(climbingMauersturmFuer(gestempelt(), "md1")).toBe("alt");
    expect(climbingMauersturmUmschlag(gestempelt(), "md1")).toEqual({});
    for (const d of ["climbing", "alle"]) expect(arenaFormatByDisciplineId(gestempelt(), "md1", d)?.climbingMauersturm).toBeUndefined();
  });
  it("neue Spiele bekommen keinen Stempel", () => {
    const s = stand();
    expect(stempleClimbingMauersturmNeuesSpiel(s)).toBe(s);
    expect(stempleClimbingMauersturm(s)).toBe(s);
  });
});

describe("Mauersturm: mit gebauter Buehne (Test-Parameter)", () => {
  it("nur neue Battle-Spiele werden gestempelt", () => {
    const neu = stempleClimbingMauersturmNeuesSpiel(stand(), true) as unknown as Mit;
    expect(neu.seasonState.climbingMauersturm?.ursprung).toBe("neu");
    expect(climbingMauersturmFuer(neu as never, "md1", true)).toBe("neu");
    expect(climbingMauersturmUmschlag(neu as never, "md1", true)).toEqual({ climbingMauersturm: "neu" });
    const liga = { ...(stand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleClimbingMauersturmNeuesSpiel(liga, true)).toBe(liga);
  });
  it("laufende Spielstaende bleiben fuer immer beim alten Climbing", () => {
    const alt = stand();
    expect(stempleClimbingMauersturm(alt)).toBe(alt);
    expect(climbingMauersturmFuer(alt, "md1", true)).toBe("alt");
    const spaeter = stand({ seasonId: "s2" });
    expect(climbingMauersturmFuer(spaeter, "md1", true)).toBe("alt");
  });
  it("Rueckweg aus und Notbremse aus-sofort", () => {
    process.env.OLY_CLIMBING_MAUERSTURM = "aus";
    const neu = stand();
    expect(stempleClimbingMauersturmNeuesSpiel(neu, true)).toBe(neu);
    expect(climbingMauersturmFuer(stempleClimbingMauersturm(gestempelt()), "md1", true)).toBe("alt");
    process.env.OLY_CLIMBING_MAUERSTURM = "aus-sofort";
    expect(climbingMauersturmFuer(gestempelt(), "md1", true)).toBe("alt");
  });
});
