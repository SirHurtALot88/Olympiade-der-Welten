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

describe("Entwicklungs-Tafel nutzt den Saisonstart", () => {
  it("liest den Startwert aus dem Saisonstart, nicht aus der Basislinie, und zeigt die Veraenderung mit einer Nachkommastelle", async () => {
    const quelle = await lies("app/foundation/spielerprofil/TabEntwicklung.tsx");
    expect(quelle).toContain("data.saisonStartAttribute");
    expect(quelle).not.toContain("baseline.get(");
    expect(quelle).toMatch(/zahl\(heute, 1\)/);
    expect(quelle).toMatch(/vorzeichen\(delta, 1\)/);
    expect(quelle).toMatch(/is-plus/);
    expect(quelle).toMatch(/is-minus/);
  });
});
