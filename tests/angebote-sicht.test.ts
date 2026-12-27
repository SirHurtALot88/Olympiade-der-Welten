/**
 * Der Browser bekommt Angebote ohne die Rechengrößen der KI-Klubs; beim Zurückschreiben gelten die Werte des Servers (`lib/market/angebote-sicht.ts`).
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { angeboteStandFuerBrowser, uebernehmeServerAngebotsWerte } from "@/lib/market/angebote-sicht";

const server = {
  seasonState: {
    angebote: [
      { id: "ki", kiZahlung: 31, kiLernGrenze: 33, kiGrenze: 32, betrag: 20 },
      { id: "mensch", betrag: 12 },
    ],
    kiGebote: { seasonId: "s", matchdayId: null, verloren: 0, gebote: [{ teamId: "K", playerId: "p", betrag: 18, zahlungsbereitschaft: 30, lernGrenze: 31 }] },
    verkaufVormerkungen: [{ teamId: "M", activePlayerId: "r", vermittler: { angebote: [{ teamId: "K", preis: 10, zb: 14 }] } }],
  },
} as unknown as GameState;

describe("Angebote für den Browser", () => {
  const sicht = angeboteStandFuerBrowser(server);

  it("enthält keine Grenzen der KI, zeigt aber weiter, dass ein KI-Klub am Tisch sitzt", () => {
    const text = JSON.stringify(sicht);
    for (const wert of ["31", "33", "32", "30", "14"]) expect(text).not.toContain(wert);
    expect(sicht.seasonState.angebote![0]).toEqual({ id: "ki", kiZahlung: 0, betrag: 20 });
    expect(sicht.seasonState.angebote![1]).toBe(server.seasonState.angebote![1]);
  });

  it("zurückgeschrieben bleiben die Werte des Servers erhalten, auch wenn der Client etwas anderes schickt", () => {
    const veraendert = { ...sicht, seasonState: { ...sicht.seasonState, angebote: sicht.seasonState.angebote!.map((a) => ({ ...a, kiLernGrenze: 1 })) } };
    const zurueck = uebernehmeServerAngebotsWerte(veraendert, server);
    expect(zurueck.seasonState.angebote).toEqual(server.seasonState.angebote);
    expect(zurueck.seasonState.kiGebote).toEqual(server.seasonState.kiGebote);
    expect(zurueck.seasonState.verkaufVormerkungen).toEqual(server.seasonState.verkaufVormerkungen);
  });
});
