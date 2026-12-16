import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { baueArenaFixtureErgebnisse } from "@/lib/battle/arena-headless-runner";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

// KARTEN UND SPERREN (16.12.): Zeitfahren und TDM liefern die gezeigten Karten als EIGENES Feld `karten` (Namen), das bis ins Fixture-Ergebnis (Spieler-IDs) durchgereicht wird.
// Reine Nachlese: Seiten und Boxscore bleiben zeichengleich, ohne Schiri gibt es kein Feld.
describe("Karten durchreichen (Headless-Runner)", () => {
  const eindeutig = [{ homeTeamId: "TA", awayTeamId: "TB", seed: 1, heim: [{ id: "p1", n: "Anna" }], gast: [{ id: "p2", n: "Bert" }] }] as never;
  const doppelt = [{ homeTeamId: "TA", awayTeamId: "TB", seed: 1, heim: [{ id: "p1", n: "Anna" }], gast: [{ id: "p2", n: "Bert" }, { id: "p3", n: "Anna" }] }] as never;
  const roh = (karten: unknown) => [{ disziplin: "time-trial", seiten: [1, 0] as [number, number], boxscore: [{ name: "Anna", wert: 3 }, { name: "Bert", wert: 2 }], karten }];

  it("Namen werden zu Spieler-IDs und Teams", () => {
    const [e] = baueArenaFixtureErgebnisse(eindeutig, roh([{ art: "rot", a: "Anna", b: "Bert", vorfall: "raus" }]), "time-trial", "bahn");
    expect(e!.karten).toEqual([{ art: "rot", spielerId: "p1", teamId: "TA", gegnerId: "p2", vorfall: "raus" }]);
    expect(e!.seiten).toEqual([1, 0]);
  });
  it("nicht eindeutiger Name: die Karte faellt weg, nie raten; ohne Feld bleibt das Ergebnis zeichengleich", () => {
    const [a] = baueArenaFixtureErgebnisse(doppelt, roh([{ art: "rot", a: "Anna", b: "Bert" }]), "time-trial", "bahn");
    expect(a).not.toHaveProperty("karten");
    const [b] = baueArenaFixtureErgebnisse(eindeutig, [{ disziplin: "time-trial", seiten: [1, 0], boxscore: [{ name: "Anna", wert: 3 }] }], "time-trial", "bahn");
    expect(b).not.toHaveProperty("karten");
  });
});

describe("Karten aus dem echten Node-Motor", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
  }, 120_000);
  afterAll(() => seite?.schliessen?.());

  it("Zeitfahren: mit Schiri kommen Karten (Namen, Art), Seiten und Boxscore bleiben gleich; ohne Schiri kein Feld", async () => {
    const aus = await seite.evaluate(() => {
      const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
      const karten: Array<{ art: string; a: string; b: string }> = [];
      let gleich = 0, n = 0, ohneSchiriMitFeld = 0;
      A.bahnKontakt("qa");
      A.schiriQa({ sehen: true, haerte: 2 });
      for (let s = 0; s < 8; s += 1) {
        const mit = A.spieleBahnMitSupport("time-trial", 7000 + s * 13);
        const ohne = A.spieleBahn("time-trial", 7000 + s * 13);
        n += 1;
        if (JSON.stringify(mit.seiten) === JSON.stringify(ohne.seiten) && JSON.stringify(mit.boxscore) === JSON.stringify(ohne.boxscore)) gleich += 1;
        for (const k of mit.karten ?? []) karten.push(k);
      }
      A.schiriQa(false);
      for (let s = 0; s < 3; s += 1) if ("karten" in A.spieleBahnMitSupport("time-trial", 7000 + s * 13)) ohneSchiriMitFeld += 1;
      A.schiriQa(null);
      A.bahnKontakt(null);
      return { karten, gleich, n, ohneSchiriMitFeld };
    });
    expect(aus.gleich).toBe(aus.n);
    expect(aus.karten.length).toBeGreaterThan(0);
    for (const k of aus.karten) {
      expect(["gelb", "zeit", "rot"]).toContain(k.art);
      expect(typeof k.a).toBe("string");
    }
    expect(aus.ohneSchiriMitFeld).toBe(0);
  }, 180_000);

  it("TDM: mit Schiri und erzwungenem Dreck kommen Karten, Seiten bleiben gleich", async () => {
    const aus = await seite.evaluate(() => {
      const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
      const karten: Array<{ art: string; a: string; b: string; vorfall: string }> = [];
      let gleich = 0, n = 0;
      A.tdmSchiri("an");
      A.tdmSchiriErzwinge(true);
      for (let s = 0; s < 6; s += 1) {
        const mit = A.spieleTdmGefechtMitBeziehungen("tdm", 100 + s * 17);
        const ohne = A.spieleTdmGefecht("tdm", 100 + s * 17);
        n += 1;
        if (JSON.stringify(mit.seiten) === JSON.stringify(ohne.seiten)) gleich += 1;
        for (const k of mit.karten ?? []) karten.push(k);
      }
      A.tdmSchiriErzwinge(false);
      A.tdmSchiri(null);
      return { karten, gleich, n };
    });
    expect(aus.gleich).toBe(aus.n);
    expect(aus.karten.length).toBeGreaterThan(0);
    for (const k of aus.karten) {
      expect(["gelb", "zeit", "rot"]).toContain(k.art);
      expect(["camp", "heiler", "falle"]).toContain(k.vorfall);
    }
  }, 240_000);
});
