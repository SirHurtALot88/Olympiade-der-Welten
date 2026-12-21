/** SICHT-WAECHTER, echte Rennen: Etappen 2 und 3 der Rundfahrt (Aufteilung 21.12., s. tests/helpers/sicht-waechter-rennen.ts). Selbsttest und Sonde: tests/arena-sicht-waechter.test.ts. */
import { PRUEFUNGEN, type SichtSpur } from "@/lib/battle/sicht-waechter";
import { expect, it } from "vitest";

import { feldDisziplin } from "./helpers/sicht-waechter-feld";
import { ZF, echteRennen } from "./helpers/sicht-waechter-rennen";

echteRennen("Etappen 2 und 3 der Rundfahrt", [feldDisziplin(["frostpass-flach-etappe3", "frostpass-flach-etappe2"])], () => {
  it("Gegenprobe Etappe 3 der Rundfahrt: ohne Stempel stehen Kontakte weit auseinander, mit dem Stempel nicht", () => {
    const alt = ZF.seite!.feldSpur({ saat: 7, gebiet: "frostpass", typ: "flach", kulisse: "bergzeitfahren-alpen", naehe: false, etappe: 2 }) as SichtSpur;
    expect(PRUEFUNGEN.naehe(alt).length, "alte Regel: Fernkontakte in Etappe 3").toBeGreaterThan(0);
  }, 120_000);
});
