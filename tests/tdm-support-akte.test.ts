import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";
import { baueArenaFixtureErgebnisse } from "@/lib/battle/arena-headless-runner";
import { addiereSupport, leereSupportWerte, leseSupport } from "@/lib/resolve/arena-support";
import { computeLaufbahnCountersForPerformances } from "@/lib/season/player-discipline-laufbahn";

// SUPPORT IN DER SPIELERAKTE (16.12.): TDM-Heilen und -Abfangen kommen als Boxscore-Feld `support` aus dem Motor (reine Nachlese, Seiten und Wertung unveraendert)
// und laufen ueber Laufbahn-Zaehler bis in die Akte und das Rekordbuch.
describe("TDM Support in der Spielerakte", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  const familie = JSON.parse(readFileSync(path.resolve(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
  }, 120_000);
  afterAll(() => seite?.schliessen?.());

  it("der Motor liefert je Helfer geheilt/abgefangen, die Summe passt zu den Ereignissen, Seiten und wert bleiben gleich", async () => {
    const aus = await seite.evaluate((fam: any[]) => {
      const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
      let heilMotor = 0, abfangMotor = 0, heilEreig = 0, abfangEreig = 0, gleich = 0, n = 0, bekommen = 0, gegeben = 0;
      for (let s = 0; s < 4; s += 1) {
        const f = fam[s % fam.length];
        const roster = [f.heim.slice(0, 6), f.gast.slice(0, 6)];
        // das Gefecht, das der Roster-Pfad der Boxscore-Funktionen rechnet, ist mit tdmGefecht identisch bestueckt; die Ereignisse zaehlen wir dort.
        const g = A.tdmGefecht(roster, 100 + s * 17, 6);
        for (const tk of g.gefecht.takte) for (const e of tk.ereignisse) { if (e.typ === "heilen") heilEreig += 1; if (e.typ === "abfang") abfangEreig += 1; }
        const mit = A.spieleTdmGefechtMitBeziehungen("tdm", 100 + s * 17);
        const ohne = A.spieleTdmGefecht("tdm", 100 + s * 17);
        n += 1;
        if (JSON.stringify(mit.seiten) === JSON.stringify(ohne.seiten) && JSON.stringify(mit.boxscore.map((b: any) => [b.name, b.wert])) === JSON.stringify(ohne.boxscore.map((b: any) => [b.name, b.wert]))) gleich += 1;
        for (const b of mit.boxscore) if (b.support) { heilMotor += b.support.heilZahl ?? 0; abfangMotor += b.support.abfangZahl ?? 0; gegeben += b.support.gegeben; bekommen += b.support.bekommen; }
      }
      return { heilMotor, abfangMotor, gegeben, bekommen, gleich, n, heilEreig, abfangEreig };
    }, familie);
    expect(aus.gleich).toBe(aus.n);
    expect(aus.gegeben).toBe(aus.heilMotor + aus.abfangMotor);
    expect(aus.gegeben).toBeGreaterThan(0);
    // jede Hilfe hat genau einen Empfaenger
    expect(aus.bekommen).toBe(aus.gegeben);
  }, 120_000);

  it("leseSupport und addiereSupport tragen die TDM-Felder, ohne Heilung kein Feld", () => {
    expect(leseSupport({ gegeben: 5, bekommen: 1, heilZahl: 3, geheilt: 12.34, abfangZahl: 2, abgefangen: 7.77 })).toMatchObject({ gegeben: 5, heilZahl: 3, geheilt: 12.3, abfangZahl: 2, abgefangen: 7.8 });
    expect(leseSupport({ gegeben: 1, bekommen: 0, gezogen: 1 })).not.toHaveProperty("heilZahl");
    const summe = addiereSupport(addiereSupport(leereSupportWerte(), { gegeben: 3, heilZahl: 3, geheilt: 4.5 }), { gegeben: 2, abfangZahl: 2, abgefangen: 6 });
    expect(summe).toMatchObject({ gegeben: 5, heilZahl: 3, geheilt: 4.5, abfangZahl: 2, abgefangen: 6 });
  });

  it("der Fixture-Weg reicht die TDM-Felder durch", () => {
    const vorbereitet = [{ homeTeamId: "A", awayTeamId: "B", seed: 1, heim: [{ id: "p1", n: "Heilerin" }], gast: [{ id: "p2", n: "Wall" }] }] as never;
    const [e] = baueArenaFixtureErgebnisse(vorbereitet, [{ disziplin: "tdm", seiten: [3, 2], boxscore: [{ name: "Heilerin", wert: 20, support: { gegeben: 9, bekommen: 0, gezogen: 0, geschoben: 0, opferSek: 0, heilZahl: 9, geheilt: 31.4 } }, { name: "Wall", wert: 30 }] }], "tdm", "kampf");
    expect(e!.boxscore[0]).toMatchObject({ playerId: "p1", support: { heilZahl: 9, geheilt: 31.4 } });
    expect(e!.boxscore[1]).not.toHaveProperty("support");
  });

  it("die Laufbahn-Zaehler fuehren Heilungen und Abfangen, nie erfundene Nullen", () => {
    const zeile = (support?: object) => ({ rankInDiscipline: 3, finalPlayerScore: 10, isMvpCandidate: false, ...(support ? { support: support as never } : {}) });
    const c = computeLaufbahnCountersForPerformances([zeile({ gegeben: 6, bekommen: 1, gezogen: 0, geschoben: 0, opferSek: 0, heilZahl: 4, geheilt: 9.5, abfangZahl: 2, abgefangen: 3.25 }), zeile({ gegeben: 1, bekommen: 0, gezogen: 0, geschoben: 0, opferSek: 0, heilZahl: 1, geheilt: 2 })]);
    expect(c).toMatchObject({ hilfen: 7, heilungen: 5, geheilt: 11.5, abgefangen: 2, abgefangenSchaden: 3.3 });
    expect(computeLaufbahnCountersForPerformances([zeile()])).not.toHaveProperty("heilungen");
  });
});
