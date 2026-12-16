import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { baueArenaFixtureErgebnisse } from "@/lib/battle/arena-headless-runner";
import { istEchteNaehe } from "@/lib/beziehungen/begegnungen";

// @ts-expect-error reines JS-Hilfsmodul ohne Typen
import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

// BEZIEHUNGEN (B2, 15.12.): die Kontakte des Zeitfahrens kommen als EIGENES Feld `begegnungen` aus dem Motor bis ins Fixture-Ergebnis; `seiten` und `boxscore` bleiben unberuehrt.
describe("Begegnungen durchreichen (Headless-Runner)", () => {
  const vorbereitet = [
    { homeTeamId: "TA", awayTeamId: "TB", seed: 1, heim: [{ id: "p1", n: "Anna" }], gast: [{ id: "p2", n: "Bert" }, { id: "p3", n: "Anna" }] },
  ] as never;
  const vorbereitetEindeutig = [
    { homeTeamId: "TA", awayTeamId: "TB", seed: 1, heim: [{ id: "p1", n: "Anna" }], gast: [{ id: "p2", n: "Bert" }] },
  ] as never;
  const roh = (begegnungen: unknown) => [{ disziplin: "time-trial", seiten: [1, 0] as [number, number], boxscore: [{ name: "Anna", wert: 3 }, { name: "Bert", wert: 2 }], begegnungen }];

  it("Namen werden zu Spieler-IDs und Teams, Abstand und Art bleiben", () => {
    const [e] = baueArenaFixtureErgebnisse(vorbereitetEindeutig, roh([{ art: "raus", a: "Anna", b: "Bert", abstandM: 1.2 }]), "time-trial", "bahn");
    expect(e!.begegnungen).toEqual([{ art: "rempler", akteurId: "p1", zielId: "p2", abstandM: 1.2, akteurTeamId: "TA", zielTeamId: "TB" }]);
    expect(e!.seiten).toEqual([1, 0]);
    expect(e!.boxscore.map((b) => b.wert)).toEqual([3, 2]);
  });

  it("nicht eindeutige Namen (zwei Anna im Duell): die Begegnung faellt weg, nie raten", () => {
    const [e] = baueArenaFixtureErgebnisse(vorbereitet, roh([{ art: "raus", a: "Anna", b: "Bert", abstandM: 1.2 }]), "time-trial", "bahn");
    expect(e).not.toHaveProperty("begegnungen");
  });

  it("ohne Feld im Motor-Ergebnis bleibt das Fixture-Ergebnis zeichengleich", () => {
    const [e] = baueArenaFixtureErgebnisse(vorbereitetEindeutig, [{ disziplin: "time-trial", seiten: [1, 0], boxscore: [{ name: "Anna", wert: 3 }] }], "time-trial", "bahn");
    expect(e).not.toHaveProperty("begegnungen");
  });
});

describe("Begegnungen aus dem echten Node-Motor (Zeitfahren)", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
  }, 120_000);
  afterAll(() => seite?.schliessen());

  it("spieleBahnMitSupport meldet echte Kontakte mit Abstand in der Naehe-Grenze und aendert Seiten und Boxscore nicht", async () => {
    const aus = await seite.evaluate(() => {
      const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
      const gesehen: Array<{ art: string; a: string; b: string; abstandM: number }> = [];
      let gleich = 0, n = 0;
      A.bahnKontakt("qa"); // Messhebel: zwingt Kontakte in die Rechnung (nur Test, nie im Spiel)
      for (let s = 0; s < 6; s += 1) {
        const mit = A.spieleBahnMitSupport("time-trial", 7000 + s * 13);
        const ohne = A.spieleBahn("time-trial", 7000 + s * 13);
        n += 1;
        if (JSON.stringify(mit.seiten) === JSON.stringify(ohne.seiten) && JSON.stringify(mit.boxscore) === JSON.stringify(ohne.boxscore)) gleich += 1;
        for (const b of mit.begegnungen ?? []) gesehen.push(b);
      }
      A.bahnKontakt(null);
      return { gesehen, gleich, n };
    });
    expect(aus.gleich).toBe(aus.n);
    expect(aus.gesehen.length).toBeGreaterThan(0);
    for (const b of aus.gesehen) {
      expect(["raus", "sturz", "anschieben", "hilfe"]).toContain(b.art);
      expect(istEchteNaehe(b, "time-trial"), `${b.art} ${b.a}-${b.b} ${b.abstandM} m`).toBe(true);
    }
  }, 120_000);

  it("eine andere Bahn-Disziplin liefert nie das Protokoll eines frueheren Zeitfahrens", async () => {
    const aus = await seite.evaluate(() => {
      const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
      A.bahnKontakt("qa");
      const zf = A.spieleBahnMitSupport("time-trial", 7000);
      A.bahnKontakt(null);
      const climbing = A.spieleBahnMitSupport("climbing", 7000);
      return { zf: (zf.begegnungen ?? []).length, climbing: climbing && "begegnungen" in climbing };
    });
    expect(aus.zf).toBeGreaterThan(0);
    expect(aus.climbing).toBe(false);
  }, 120_000);
});
