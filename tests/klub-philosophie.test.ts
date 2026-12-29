import { describe, expect, it } from "vitest";

import { nachwuchsFaktor, philosophieFaktor, philosophieFuer, schwaechenGewicht, type Philosophie } from "@/lib/ai/klub-philosophie";
import type { GameState } from "@/lib/data/olyDataTypes";
import { wichtigkeitFuer } from "@/lib/market/spieler-wichtigkeit";
import { MENSCHEN_NACHRUESTBAR, MENSCHEN_TEILE, stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";

const linie = (teil: Partial<Philosophie> = {}): Philosophie => ({
  haupt: "men",
  neben: "soc",
  staerke: 1,
  rang: 9,
  steht: false,
  breite: 0,
  eigen: [80, 70, 60, 50, 45, 40],
  eigenNeben: [60, 55, 50, 45, 40, 35],
  grundbedarf: false,
  ...teil,
});
const werte = (men: number, soc = 20) => ({ pow: 20, spe: 20, men, soc });

/** Zwölf Klubs, je sechs Spieler; der Wizards-Klub `W` setzt auf Mental. */
function stand(menW: number, teile?: string[]): GameState {
  const ids = ["W", ...Array.from({ length: 11 }, (_, i) => `T${i}`)];
  const players = ids.flatMap((t) => Array.from({ length: 6 }, (_, i) => ({ id: `${t}-${i}`, coreStats: { pow: 20, spe: 20, men: t === "W" ? menW : 50, soc: 20 } })));
  const basis = {
    season: { id: "season-1" },
    seasonState: { seasonId: "season-1" },
    teams: ids.map((teamId) => ({ teamId, humanControlled: false, cash: 50 })),
    teamIdentities: ids.map((teamId) => ({ teamId, pow: teamId === "W" ? 2 : 5, spe: teamId === "W" ? 1.6 : 5, men: teamId === "W" ? 14.4 : 5, soc: teamId === "W" ? 2 : 5, playerMin: 6 })),
    players,
    rosters: players.map((p) => ({ teamId: p.id.split("-")[0], playerId: p.id })),
  } as unknown as GameState;
  return stempleMenschenRegelNeuesSpiel(basis, teile ?? MENSCHEN_TEILE);
}

describe("Klub-Philosophie", () => {
  it("ist ein Teil der Spur Menschen und nachrüstbar", () => {
    expect(MENSCHEN_TEILE).toContain("philosophie");
    expect(MENSCHEN_NACHRUESTBAR).toContain("philosophie");
  });

  it("kennt Hauptachse und Rang; Allrounder und Spiele ohne den Teil haben keine Linie", () => {
    expect(philosophieFuer(stand(40), "W")).toMatchObject({ haupt: "men", rang: 12, steht: false, staerke: 1 });
    expect(philosophieFuer(stand(60), "W")).toMatchObject({ rang: 1, steht: true });
    expect(philosophieFuer(stand(40), "T0")).toBeNull();
    expect(philosophieFuer(stand(40, MENSCHEN_TEILE.filter((t) => t !== "philosophie")), "W")).toBeNull();
  });

  it("Linie fehlt: Spitzenspieler vor Verstärkung vor Lückenfüller", () => {
    const ph = linie();
    const [spitze, hebt, daneben] = [werte(75), werte(50), werte(20)].map((w) => philosophieFaktor(ph, w));
    expect(spitze).toBeGreaterThan(hebt!);
    expect(hebt).toBeGreaterThan(1);
    expect(daneben).toBeLessThan(1);
    expect(schwaechenGewicht(ph, "men")).toBeGreaterThan(schwaechenGewicht(ph, "pow"));
  });

  it("Linie steht: Nebenachse ausbauen, nichts wird abgewertet", () => {
    const ph = linie({ rang: 2, steht: true });
    expect(philosophieFaktor(ph, werte(20, 50))).toBeGreaterThan(1);
    expect(philosophieFaktor(ph, werte(20))).toBe(1);
  });

  it("Grundbedarf geht vor; Allrounder-Sportchef straft weniger ab; Nachwuchs folgt der Linie", () => {
    expect(philosophieFaktor(linie({ grundbedarf: true }), werte(20))).toBe(1);
    expect(philosophieFaktor(linie({ breite: 1 }), werte(20))).toBeGreaterThan(philosophieFaktor(linie(), werte(20)));
    expect(nachwuchsFaktor(linie(), werte(60))).toBeGreaterThan(nachwuchsFaktor(linie(), { pow: 60, spe: 20, men: 20, soc: 20 }));
    expect(nachwuchsFaktor(null, werte(60))).toBe(1);
  });

  it("Kernträger der fehlenden Linie zählt beim Verkaufen als Leistungsträger", () => {
    const gs = stand(40);
    expect(wichtigkeitFuer(gs, { verkaeuferTeamId: "W", playerId: "W-0" })?.stufe).toBe("leistungstraeger");
  });
});
