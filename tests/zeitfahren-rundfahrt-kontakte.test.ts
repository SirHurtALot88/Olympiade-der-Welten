/**
 * RUNDFAHRT: KONTAKTE UND SCHIRI-KARTEN ALLER DREI ETAPPEN (23.12.): der Motor legt Kontakt-Protokoll und Karten-Liste je Etappe neu an; gebucht wurde nur die letzte.
 * Soll je Etappe = die Sicht-Sonde (`zfSichtLauf`, faehrt dasselbe Rennen und schreibt die Ereignisse genau dieser Etappe auf).
 */
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

const SATZ = [
  { art: "feld", typ: "flach", gebiet: "frostpass", modus: "team" },
  { art: "zeitfahren", typ: "flach", gebiet: "wuestenpfad", modus: "team" },
  { art: "feld", typ: "kopfstein", gebiet: "moorwald", modus: "team" },
];

describe("Zeitfahren-Rundfahrt: Nachlese ueber alle Etappen (Node-Motor)", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
  }, 120_000);
  afterAll(() => seite?.schliessen?.());

  it("begegnungen und karten enthalten jede Etappe; ohne Rundfahrt bleibt nichts vom Rennen davor haengen", async () => {
    const aus = await seite.evaluate((satz) => {
      const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
      const BUCHBAR = ["raus", "sturz", "anschieben", "hilfe"];
      A.setDisc("time-trial");
      A.bahnKontakt("qa");
      A.schiriQa({ sehen: true, haerte: 2 });
      A.zeitfahrenRundfahrt(satz);
      const etappen = [0, 1, 2].map((etappe) => A.zfSichtLauf(7013, { etappe, kontakt: "qa", zeichnen: false }));
      const soll = {
        kontakte: etappen.map((e) => e.ereignisse.filter((x: { art: string }) => BUCHBAR.includes(x.art)).map((x: { art: string }) => x.art)),
        karten: etappen.map((e) => e.schiriKarten),
      };
      const rundfahrt = A.spieleBahnMitSupport("time-trial", 7013);
      A.zeitfahrenRundfahrt(null);
      const einzeln = A.spieleBahnMitSupport("time-trial", 7013);
      const einzelSoll = A.zfSichtLauf(7013, { kontakt: "qa", zeichnen: false });
      A.schiriQa(null);
      A.bahnKontakt(null);
      return {
        soll,
        kontakte: (rundfahrt.begegnungen ?? []).map((x: { art: string }) => x.art),
        karten: rundfahrt.karten ?? [],
        einzeln: (einzeln.begegnungen ?? []).map((x: { art: string }) => x.art),
        einzelSoll: einzelSoll.ereignisse.filter((x: { art: string }) => BUCHBAR.includes(x.art)).map((x: { art: string }) => x.art),
        einzelKarten: einzeln.karten ?? [],
        einzelKartenSoll: einzelSoll.schiriKarten,
      };
    }, SATZ);
    // Der Fall ist nur dann geprueft, wenn auch VOR der letzten Etappe etwas passiert ist.
    expect(aus.soll.kontakte[0]!.length + aus.soll.kontakte[1]!.length).toBeGreaterThan(0);
    expect(aus.soll.karten[0]!.length + aus.soll.karten[1]!.length).toBeGreaterThan(0);
    expect(aus.kontakte).toEqual(aus.soll.kontakte.flat());
    expect(aus.karten).toEqual(aus.soll.karten.flat());
    expect(aus.einzeln).toEqual(aus.einzelSoll);
    expect(aus.einzelKarten).toEqual(aus.einzelKartenSoll);
  }, 240_000);
});
