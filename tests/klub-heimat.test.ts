import { describe, expect, it } from "vitest";

import teams from "@/data/source/teams.json";
import { wappenPlaetze, type KartenKlub } from "@/app/foundation/weltkarte/WeltkarteKlubs";
import { KLUB_HEIMAT, NACHBAR_BIS, heimatEntfernung, heimatVon, nachbarnVon, sindNachbarn } from "@/lib/welt/klub-heimat";

const liste = (Array.isArray(teams) ? teams : (teams as { teams: unknown[] }).teams) as Array<{ teamId: string; name: string }>;
const ids = liste.map((t) => t.teamId);

describe("Heimat der Klubs", () => {
  it("gibt jedem Klub einen vorhandenen Ort und kennt keine fremden Klubs", () => {
    expect(ids.length).toBe(40);
    for (const id of ids) expect(heimatVon(id), id).not.toBeNull();
    expect(Object.keys(KLUB_HEIMAT).sort()).toEqual([...ids].sort());
  });

  it("misst Entfernung und Nachbarschaft in beide Richtungen gleich", () => {
    expect(heimatEntfernung("R-C", "T-T")).toBe(0);
    expect(heimatEntfernung("R-C", "H-T")).toBeGreaterThan(NACHBAR_BIS);
    expect(heimatEntfernung("R-C", "gibt-es-nicht")).toBeNull();
    expect(sindNachbarn("R-C", "M-M")).toBe(true);
    expect(sindNachbarn("R-C", "R-C")).toBe(false);
    expect(nachbarnVon("R-C", ids)[0]).toBe("T-T");
    const paare = ids.flatMap((a, i) => ids.slice(i + 1).filter((b) => sindNachbarn(a, b) && sindNachbarn(b, a)));
    // Zahl aus dem Konzept: wer Orte verschiebt, ändert damit Derbys.
    expect(paare.length).toBe(69);
  });
});

describe("Wappen auf der Weltkarte", () => {
  const klubs: KartenKlub[] = liste.map((t) => ({ teamId: t.teamId, name: t.name, logo: null, initialen: t.teamId, liga: null, eigen: t.teamId === "V-W" }));

  it.each([
    [1.6, false],
    [1.3, false],
    [1, true],
    [0.5, true],
  ])("verdeckt bei Maßstab %s kein Wappen ein anderes und bleibt am Heimatort", (k, nah) => {
    const plaetze = wappenPlaetze(klubs, k, nah);
    expect(plaetze.length).toBe(40);
    plaetze.forEach((a, i) => {
      for (const b of plaetze.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.klub.teamId}/${b.klub.teamId}`).toBeGreaterThan(a.r + b.r);
      expect(Math.hypot(a.x - a.heimat.x, a.y - a.heimat.y), a.klub.teamId).toBeLessThan(200);
    });
  });
});
