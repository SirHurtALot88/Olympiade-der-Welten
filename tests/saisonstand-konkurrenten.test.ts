import { describe, expect, it } from "vitest";

import { aufAbGrenzen } from "@/lib/season/auf-abstieg";
import { restprogramme, waehleKonkurrenten, zielVon } from "@/lib/season/saisonstand-konkurrenten";
import type { LigaModell, SaisonTeam } from "@/lib/season/saisonstand-liga-modell";

const grenzen = aufAbGrenzen(20, true);

function modell(punkte: (number | null)[], rest: Record<number, number[]> = {}): LigaModell<unknown> {
  const teams = punkte.map((p, i) => ({
    id: `t${i + 1}`,
    platz: i + 1,
    punkte: p,
    kaderRang: 20 - i,
    rest: (rest[i + 1] ?? []).map((g, k) => ({ st: 13 + k, matchdayId: `m${k}`, gegnerId: `t${g}`, heim: true })),
  })) as unknown as SaisonTeam<unknown>[];
  return { teams, nachId: new Map(teams.map((t) => [t.id, t])), gespielt: 12, gewertet: [], groesse: teams.length };
}

const fallend = modell(Array.from({ length: 20 }, (_, i) => 50 - i * 2));
const eingang = { grenzen, mitPlayoff: true };
const ids = (m: ReturnType<typeof waehleKonkurrenten>) => m.teams.map((t) => t.id);

describe("waehleKonkurrenten", () => {
  it("Ziel folgt der Tabellenlage je Liga", () => {
    expect(zielVon(1, 2, 20, grenzen, true).ziel).toBe("auf");
    expect(zielVon(grenzen.aufstiegBis + 1, 2, 20, grenzen, true).ziel).toBe("relauf");
    expect(zielVon(12, 2, 20, grenzen, false).ziel).toBe("auf");
    expect(zielVon(2, 1, 20, grenzen, true).ziel).toBe("meister");
    expect(zielVon(12, 1, 20, grenzen, true).ziel).toBe("klasse");
  });

  it("fünf Zeilen nach Platz, das eigene Team dabei, die Gegenseite der Grenze vertreten", () => {
    const oben = waehleKonkurrenten(fallend, { ...eingang, liga: 2, fokusId: "t2" });
    expect(oben.teams).toHaveLength(5);
    expect(ids(oben)).toContain("t2");
    expect(ids(oben)).toContain(`t${grenzen.aufstiegBis + 1}`);
    const platz = oben.teams.map((t) => t.platz);
    expect(platz).toEqual([...platz].sort((a, b) => a - b));
    const unten = waehleKonkurrenten(fallend, { ...eingang, liga: 2, fokusId: "t12" });
    expect(ids(unten)).toContain(`t${grenzen.aufstiegChanceBis}`);
  });

  it("ohne Team die Spitze", () => {
    const spitze = waehleKonkurrenten(fallend, { ...eingang, liga: 1, fokusId: null });
    expect(spitze.ziel).toBe("spitze");
    expect(ids(spitze)).toEqual(["t1", "t2", "t3", "t4", "t5"]);
  });

  it("am Saisonanfang ohne Punkte zählt der Platzabstand", () => {
    const leer = modell(Array.from({ length: 20 }, () => null));
    const r = waehleKonkurrenten(leer, { ...eingang, liga: 2, fokusId: "t10" });
    expect(r.teams).toHaveLength(5);
    expect(ids(r)).toContain("t9");
    expect(ids(r)).toContain("t11");
  });
});

describe("restprogramme", () => {
  it("Schnitt aus den Plätzen der offenen Gegner, Rang 1 = leichtestes", () => {
    const m = modell([30, 20, 10, 5], { 1: [3, 4], 2: [1], 3: [1, 2] });
    const r = restprogramme(m, true);
    expect(r.schnitte.get("t1")).toBe(3.5);
    expect(r.schnitte.get("t2")).toBe(1);
    expect(r.schnitte.has("t4")).toBe(false);
    expect(r.raenge.get("t1")).toBe(1);
  });
});
