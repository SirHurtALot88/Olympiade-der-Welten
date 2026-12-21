/** SICHT-WAECHTER, echte Rennen: Feld-Etappe 1 der Rundfahrt in drei Gebieten (Aufteilung 21.12., s. tests/helpers/sicht-waechter-rennen.ts). Selbsttest und Sonde: tests/arena-sicht-waechter.test.ts. */
import { PRUEFUNGEN, type SichtSpur } from "@/lib/battle/sicht-waechter";
import { expect, it } from "vitest";

import { FELD_LAEUFE, feldDisziplin, feldSpuren } from "./helpers/sicht-waechter-feld";
import { ZF, echteRennen } from "./helpers/sicht-waechter-rennen";

echteRennen("Feld-Etappe 1 der Rundfahrt", [feldDisziplin(["frostpass-flach", "hoellenschlund-klassisch", "wuestenpfad-dirt"])], () => {
  it("Gegenprobe Feld-Etappe: mit der alten Regel (ohne Stempel) schlaegt die Naehe-Pruefung an, mit dem Stempel nicht", () => {
    const alt = ZF.seite!.feldSpur({ saat: 11, gebiet: "frostpass", typ: "flach", kulisse: "bergzeitfahren-alpen", naehe: false }) as SichtSpur;
    expect(PRUEFUNGEN.naehe(alt).length, "alte Regel: Fernkontakte").toBeGreaterThan(0);
    const neu = feldSpuren(FELD_LAEUFE[0])()[1];
    expect(PRUEFUNGEN.naehe(neu)).toEqual([]);
  }, 60_000);
});
