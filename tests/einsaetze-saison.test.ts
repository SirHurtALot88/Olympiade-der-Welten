import { describe, expect, it } from "vitest";

import type { PlayerFormState } from "@/lib/data/olyDataTypes";
import { einsaetzeDieserSaison } from "@/lib/morale/einsaetze-saison";
import { resetPlayerFormForNewSeason } from "@/lib/morale/form-moral-modifikator";

describe("Einsaetze dieser Saison", () => {
  it("zaehlt nach einem Saisonwechsel wieder von vorn, waehrend der Laufbahn-Zaehler weiterlaeuft", () => {
    const zeile = (verlauf: PlayerFormState["verlauf"]): PlayerFormState => ({ playerId: "p", teamId: "T", form: 50, lastSeasonId: "season-1", lastMatchdayId: "md-2", appearances: 30, verlauf });
    const ende = zeile([{ m: "md-1", f: 50, e: 1 }, { m: "md-2", f: 50 }]);
    expect(einsaetzeDieserSaison(ende, "season-1")).toBe(1);
    const [neu] = resetPlayerFormForNewSeason([ende])!;
    expect(neu!.appearances).toBe(30);
    expect(einsaetzeDieserSaison(neu, "season-2")).toBeNull();
    expect(einsaetzeDieserSaison({ ...neu!, lastSeasonId: "season-2", verlauf: [{ m: "md-1", f: 50 }] }, "season-2")).toBe(0);
  });
});
