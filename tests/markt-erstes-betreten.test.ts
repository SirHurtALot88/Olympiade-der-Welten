import { describe, expect, it } from "vitest";

import { istNurErstesEintragenDesTeams } from "@/lib/foundation/tabs/markt-wechsel";

const stand = (teamId: string, saveId = "s1", source = "sqlite") => ({ saveId, teamId, source });

describe("Markt: das Verhandlungsfenster bleibt beim ersten Betreten offen", () => {
  it("leer -> eigenes Team ist kein Wechsel", () => {
    expect(istNurErstesEintragenDesTeams(stand(""), stand("T-C"))).toBe(true);
  });

  it("echter Team-, Spielstand- oder Quellenwechsel räumt auf", () => {
    expect(istNurErstesEintragenDesTeams(stand("T-C"), stand("T-D"))).toBe(false);
    expect(istNurErstesEintragenDesTeams(stand(""), stand("T-C", "s2"))).toBe(false);
    expect(istNurErstesEintragenDesTeams(stand(""), stand("T-C", "s1", "mock"))).toBe(false);
  });

  it("der allererste Aufbau räumt auf", () => {
    expect(istNurErstesEintragenDesTeams(null, stand("T-C"))).toBe(false);
  });
});
