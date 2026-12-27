import { describe, expect, it } from "vitest";

import { ZIEL_POOL_ANZAHL, ZIEL_POOL_KATALOG, ZIEL_POOL_KEYS, ZIEL_POOL_NIE_ZUSAMMEN, waehleZielPool, zielPoolKeyVon, zielPoolPasst, zielPoolTempo, zielPoolVorsaison } from "@/lib/board/ziel-pool";
import { zielPoolSpielstand } from "./helpers/ziel-pool-stand";

const alle = new Set(ZIEL_POOL_KEYS);

function pruefe(wahl: string[]) {
  expect(wahl).toHaveLength(ZIEL_POOL_ANZAHL);
  expect(new Set(wahl).size).toBe(ZIEL_POOL_ANZAHL);
  expect(wahl).not.toContain("erwartung");
  const jeGruppe: Record<string, number> = {};
  for (const k of wahl) {
    const g = ZIEL_POOL_KATALOG[k as keyof typeof ZIEL_POOL_KATALOG].gruppe;
    jeGruppe[g] = (jeGruppe[g] ?? 0) + 1;
  }
  expect(jeGruppe.sport ?? 0).toBeLessThanOrEqual(1);
  for (const [g, n] of Object.entries(jeGruppe)) if (g !== "sport") expect(n).toBeLessThanOrEqual(2);
  for (const [a, b] of ZIEL_POOL_NIE_ZUSAMMEN) expect(wahl.includes(a) && wahl.includes(b)).toBe(false);
}

describe("Vorstandsziele: Auswahl aus dem Pool", () => {
  it("haelt ueber viele Spielstaende Anzahl, Gruppenlimit und Nie-zusammen ein", () => {
    const gesehen = new Set<string>();
    for (let i = 0; i < 300; i += 1) {
      const wahl = waehleZielPool(zielPoolSpielstand({ saison: 3, saat: `s${i}` }), "A-A", alle);
      pruefe(wahl);
      for (const k of wahl) gesehen.add(k);
    }
    // Ueber viele Spiele kommt jedes Ziel irgendwann dran.
    expect(gesehen.size).toBe(ZIEL_POOL_KEYS.length - 1);
  });

  it("bleibt beim Neuladen gleich", () => {
    const stand = zielPoolSpielstand({ saison: 2, saat: "fest" });
    expect(waehleZielPool(stand, "A-A", alle)).toEqual(waehleZielPool(stand, "A-A", alle));
  });

  it("wiederholt die Vorsaison nicht, ausser dem laufenden Staffel-Ziel", () => {
    for (let i = 0; i < 100; i += 1) {
      const stand = zielPoolSpielstand({
        saison: 3,
        saat: `v${i}`,
        vorsaison: [{ objectiveId: "pool-scouting" }, { objectiveId: "pool-jugend" }, { objectiveId: "board-vertragslaufzeiten", laufzeit: { vonSaisonNr: 2, bisSaisonNr: 3 } }],
      });
      expect(zielPoolVorsaison(stand, "A-A").staffelnLaeuft).toBe(true);
      const wahl = waehleZielPool(stand, "A-A", alle);
      pruefe(wahl);
      expect(wahl).toContain("staffeln");
      expect(wahl).not.toContain("scouting");
      expect(wahl).not.toContain("jugend");
    }
  });

  it("Saison 1 traegt immer das Bereichsziel als Sportziel", () => {
    for (let i = 0; i < 50; i += 1) expect(waehleZielPool(zielPoolSpielstand({ saison: 1, saat: `e${i}` }), "A-A", alle)[0]).toBe("staerke");
  });

  it("erkennt die Stellen an der Kennung und laesst Zusatzziele aus", () => {
    expect(zielPoolKeyVon({ objectiveId: "expectation-rank" })).toBe("erwartung");
    expect(zielPoolKeyVon({ objectiveId: "sport-axis-rank-pow-top-8" })).toBe("staerke");
    expect(zielPoolKeyVon({ objectiveId: "pool-gehalt" })).toBe("gehalt");
    expect(zielPoolKeyVon({ objectiveId: "sponsor-base" })).toBeNull();
    expect(zielPoolPasst(["gehalt"], "verstaerkung")).toBe(false);
  });
});

describe("Vorstandsziele: Lage am Saisonfortschritt", () => {
  const stand = (gespielt: number) => {
    const s = zielPoolSpielstand({ saison: 2, saat: "t" });
    return {
      ...s,
      season: { ...s.season, matchdayIds: Array.from({ length: 20 }, (_, i) => `md-${i}`) },
      seasonState: { ...s.seasonState, matchdayResults: Array.from({ length: gespielt }, (_, i) => ({ id: `r${i}`, seasonId: s.season.id, matchdayId: `md-${i}` })) },
    } as unknown as typeof s;
  };
  const ziel = (key: string) => ({ objectiveId: `pool-${key}`, status: "open" as const, teamId: "A-A", poolStand: null });

  it("ein noch nicht geholtes Talent wird im Lauf der Saison von Offen ueber Eng zu In Gefahr", () => {
    expect(zielPoolTempo(stand(0), ziel("talent"))?.text).toBe("Offen");
    expect(zielPoolTempo(stand(4), ziel("talent"))?.text).toBe("Offen");
    expect(zielPoolTempo(stand(12), ziel("talent"))?.text).toBe("Eng");
    expect(zielPoolTempo(stand(18), ziel("talent"))?.text).toBe("In Gefahr");
  });

  it("entschiedene und fremde Ziele bleiben unberuehrt", () => {
    expect(zielPoolTempo(stand(12), { ...ziel("talent"), status: "completed" })).toBeNull();
    expect(zielPoolTempo(stand(12), { ...ziel("talent"), objectiveId: "expectation-rank" })).toBeNull();
    expect(zielPoolTempo(stand(20), ziel("talent"))).toBeNull();
  });
});
