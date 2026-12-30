import { describe, expect, it } from "vitest";

import { naechsterEigenerZug, weitereKlubsHinweis } from "@/app/foundation/draft-modern/draft-eigener-zug";

const team = (teamId: string, ownerId: string | null, extra: object = {}) =>
  ({ teamId, name: teamId, art: ownerId ? "mensch" : "ki", ownerId, autoPick: false, status: "aktiv", startWahl: "offen", ...extra }) as never;
const zug = (teamId: string) => ({ teamId, runde: 1, platz: 3, automatisch: false }) as never;
const teams = [team("vw", "chris"), team("ps", "chris"), team("dp", "chris", { autoPick: true }), team("rr", "ramona"), team("ki", null)];
const ansicht = (teamId: string) => ({ status: "laeuft" as const, wartetAufStart: false, amZug: zug(teamId), teams });

describe("Draft mit mehreren eigenen Klubs", () => {
  it("wechselt nur zum eigenen Klub, der dran ist", () => {
    expect(naechsterEigenerZug(ansicht("ps"), "vw")?.teamId).toBe("ps");
    for (const fremd of ["rr", "ki", "vw", "dp"]) expect(naechsterEigenerZug(ansicht(fremd), "vw")).toBeNull();
    expect(naechsterEigenerZug(ansicht("vw"), "rr")).toBeNull();
    expect(naechsterEigenerZug({ ...ansicht("ps"), wartetAufStart: true }, "vw")).toBeNull();
  });
  it("Nachzug: erst wechseln, wenn der eigene Klub fertig ist", () => {
    const n = (vw: string) => ({ status: "nachzug" as const, wartetAufStart: false, amZug: null, teams: [team("vw", "chris", { status: vw }), team("ps", "chris", { status: "nachzug" })] });
    expect(naechsterEigenerZug(n("nachzug"), "vw")).toBeNull();
    expect(naechsterEigenerZug(n("fertig"), "vw")?.teamId).toBe("ps");
  });
  it("Hinweis nur bei mehreren eigenen offenen Klubs", () => {
    expect(weitereKlubsHinweis({ teams }, "vw")).toContain("vw, ps, dp");
    expect(weitereKlubsHinweis({ teams }, "rr")).toBeNull();
  });
});
