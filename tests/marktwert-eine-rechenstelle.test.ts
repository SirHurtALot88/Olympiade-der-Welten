import { describe, expect, it } from "vitest";

import { getPlayerDisplayMarketValue } from "@/lib/foundation/player-display-market-value";
import { getRosterEntryDisplayMarketValue } from "@/lib/foundation/tabs/season-stand-render-helpers";

/**
 * EIN MARKTWERT (Chris 16.12.): der live aus den Attributen berechnete Wert des Spielers.
 * Die Abschrift `rosterEntry.currentValue` darf keine Seite mehr bestimmen (am Live-Abbild wich sie bei 426 von 439 Kaderspielern ab).
 */
describe("Marktwert: eine Rechenstelle", () => {
  const player = { id: "p1", marketValue: 33.92, displayMarketValue: 33.92 } as never;
  const entry = { currentValue: 32.81, purchasePrice: 20 } as never;

  it("Kaderzeile zeigt den Marktwert des Spielers, nicht die Abschrift am Kaderplatz", () => {
    expect(getRosterEntryDisplayMarketValue(entry, player)).toBe(33.92);
    expect(getRosterEntryDisplayMarketValue(entry, player)).toBe(getPlayerDisplayMarketValue(player));
  });

  it("ohne Spieler bleibt die Abschrift der Rückfall", () => {
    expect(getRosterEntryDisplayMarketValue(entry, null)).toBe(32.81);
  });
});
