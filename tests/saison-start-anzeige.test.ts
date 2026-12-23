/**
 * SAISONSTART-ANZEIGE im Spielerprofil (Chris 16.12.): „Saisonstart → heute → Decke“.
 *
 * Der Startwert kommt aus dem Saisonbilanz-Stand (`seasonTrainingAccumulator.startAttribute`), nicht aus der
 * Basislinie: der kompakte Payload der Startseite traegt deren Attribute nicht, dort stand die Spalte immer auf „–“.
 * Reine Anzeige; die Wertung bleibt unberuehrt.
 */
import path from "node:path";
import fs from "node:fs/promises";
import { describe, expect, it } from "vitest";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { baueSaisonStartAttribute } from "@/lib/foundation/player-detail-drawer";

const WURZEL = path.resolve(__dirname, "..");
const lies = (datei: string) => fs.readFile(path.join(WURZEL, datei), "utf8");

const spielstand = (seasonId: string) => ({ season: { id: seasonId } }) as unknown as GameState;

describe("Saisonstart je Attribut", () => {
  it("nimmt den Startwert der laufenden Saison aus dem Saisonbilanz-Stand", () => {
    const spieler = {
      seasonTrainingAccumulator: { seasonId: "s2", startAttribute: { power: 34.2, speed: 85 }, matchdaysCounted: 2 },
    } as unknown as Player;
    expect(baueSaisonStartAttribute(spieler, spielstand("s2"))).toEqual({ power: 34.2, speed: 85 });
  });

  it("zeigt nichts aus einer frueheren Saison", () => {
    const spieler = {
      seasonTrainingAccumulator: { seasonId: "s1", startAttribute: { power: 30 }, matchdaysCounted: 9 },
    } as unknown as Player;
    expect(baueSaisonStartAttribute(spieler, spielstand("s2"))).toBeNull();
  });

  it("bleibt leer, solange in der Saison noch kein Spieltag gebucht ist", () => {
    const spieler = { seasonTrainingAccumulator: undefined } as unknown as Player;
    expect(baueSaisonStartAttribute(spieler, spielstand("s2"))).toBeNull();
  });

  it("gibt eine Kopie zurueck, keinen Bezug auf den Spielstand", () => {
    const start = { power: 34 };
    const spieler = {
      seasonTrainingAccumulator: { seasonId: "s2", startAttribute: start, matchdaysCounted: 1 },
    } as unknown as Player;
    const ergebnis = baueSaisonStartAttribute(spieler, spielstand("s2"));
    expect(ergebnis).not.toBe(start);
  });
});

describe("Saisonstart ohne gespeicherten Startwert: Zurueckrechnen aus dem Verlauf", () => {
  const verlaufSpieler = (seasonId: string, verlauf: unknown[], stats: Record<string, number>) =>
    ({
      attributeSheetStats: stats,
      seasonTrainingAccumulator: { seasonId, matchdaysCounted: verlauf.length, modeByMatchday: {}, accumulatedTrainingFatigue: 0, updatedAt: "x", verlauf },
    }) as unknown as Player;

  it("rechnet heute minus die gebuchten Veraenderungen (z + p - a) zurueck", () => {
    const spieler = verlaufSpieler(
      "s2",
      [
        { m: "md1", s: "t", z: { power: 1.5 }, p: { power: 0.5 }, a: { speed: 0 } },
        { m: "md2", s: "t", z: { power: 1 }, a: { power: 0.5 } },
      ],
      { power: 36, speed: 85, will: 8 },
    );
    expect(baueSaisonStartAttribute(spieler, spielstand("s2"))).toEqual({ power: 33.5, speed: 85, will: 8 });
  });

  it("zaehlt halbe, noch offene Spieltage nicht mit", () => {
    const spieler = verlaufSpieler(
      "s2",
      [
        { m: "md1", s: "t", z: { power: 1 } },
        { m: "md2", s: "t", o: true, z: { power: 9 } },
      ],
      { power: 35 },
    );
    expect(baueSaisonStartAttribute(spieler, spielstand("s2"))).toEqual({ power: 34 });
  });

  it("nimmt keinen Verlauf aus einer anderen Saison", () => {
    const spieler = verlaufSpieler("s1", [{ m: "md1", s: "t", z: { power: 1 } }], { power: 35 });
    expect(baueSaisonStartAttribute(spieler, spielstand("s2"))).toBeNull();
  });

  it("bevorzugt den gespeicherten Startwert vor dem Zurueckrechnen", () => {
    const spieler = {
      attributeSheetStats: { power: 36 },
      seasonTrainingAccumulator: { seasonId: "s2", startAttribute: { power: 30 }, matchdaysCounted: 1, modeByMatchday: {}, accumulatedTrainingFatigue: 0, updatedAt: "x", verlauf: [{ m: "md1", s: "t", z: { power: 6 } }] },
    } as unknown as Player;
    expect(baueSaisonStartAttribute(spieler, spielstand("s2"))).toEqual({ power: 30 });
  });
});

describe("Entwicklungs-Tafel nutzt den Saisonstart", () => {
  it("liest den Startwert aus dem Saisonstart, nicht aus der Basislinie, und zeigt die Veraenderung mit einer Nachkommastelle", async () => {
    // Seit 22.12. (Paket 7, #3064) rechnet der Reiter in `entwicklung/`: Start im Modell, Anzeige in der Attribut-Tabelle.
    const modell = await lies("app/foundation/spielerprofil/entwicklung/entwicklung-modell.ts");
    const tabelle = await lies("app/foundation/spielerprofil/entwicklung/AttributTabelle.tsx");
    const bausteine = await lies("app/foundation/spielerprofil/entwicklung/bausteine.tsx");
    expect(modell).toContain("data.saisonStartAttribute");
    expect(modell).not.toContain("baseline.get(");
    expect(tabelle).toContain("ton(a.delta)");
    expect(tabelle).toContain("pfeil(a.delta)");
    expect(bausteine).toMatch(/const de = \(wert[^\n]*stellen = 1\)/);
    expect(bausteine).toMatch(/is-plus/);
    expect(bausteine).toMatch(/is-minus/);
  });
});
