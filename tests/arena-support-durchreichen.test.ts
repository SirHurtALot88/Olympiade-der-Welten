import { describe, expect, it } from "vitest";

import { baueArenaFixtureErgebnisse } from "@/lib/battle/arena-headless-runner";
import { addiereSupport, leereSupportWerte, leseSupport } from "@/lib/resolve/arena-support";

// SUPPORT (Teamhilfe, 13.12.): das `support`-Feld des Motors kommt unveraendert bis ins Fixture-Ergebnis; `wert` und `seiten` bleiben unberuehrt.
describe("Support durchreichen", () => {
  const vorbereitet = [
    { homeTeamId: "A", awayTeamId: "B", seed: 1, heim: [{ id: "p1", n: "Bubblegrim" }], gast: [{ id: "p2", n: "Camille" }] },
  ] as never;
  it("reicht support mit und laesst Eintraege ohne Hilfe unveraendert", () => {
    const roh = [
      {
        disziplin: "climbing",
        seiten: [2, 0] as [number, number],
        boxscore: [
          { name: "Bubblegrim", wert: 12, support: { gegeben: 3, bekommen: 0, gezogen: 2, geschoben: 1, opferSek: 1.1 } },
          { name: "Camille", wert: 9, support: { gegeben: 0, bekommen: 3, gezogen: 0, geschoben: 0, opferSek: 0 } },
        ],
      },
    ];
    const [ergebnis] = baueArenaFixtureErgebnisse(vorbereitet, roh, "climbing", "bahn");
    expect(ergebnis!.boxscore[0]).toMatchObject({ playerId: "p1", wert: 12, support: { gegeben: 3, gezogen: 2, geschoben: 1, opferSek: 1.1 } });
    expect(ergebnis!.boxscore[1]).toMatchObject({ playerId: "p2", wert: 9, support: { bekommen: 3 } });
    const ohne = baueArenaFixtureErgebnisse(vorbereitet, [{ disziplin: "tennis", seiten: [1, 0], boxscore: [{ name: "Bubblegrim", wert: 5 }] }], "tennis", "buehneDuell");
    expect(ohne[0]!.boxscore[0]).not.toHaveProperty("support");
  });
  it("leseSupport verwirft Muell und leere Zeilen, addiereSupport summiert", () => {
    expect(leseSupport(null)).toBeNull();
    expect(leseSupport({ gegeben: 0, bekommen: 0 })).toBeNull();
    expect(leseSupport({ gegeben: -2, bekommen: "x" })).toBeNull();
    const a = addiereSupport(leereSupportWerte(), { gegeben: 1, opferSek: 0.5 });
    expect(addiereSupport(a, { gegeben: 2, bekommen: 1, opferSek: 0.6 })).toMatchObject({ gegeben: 3, bekommen: 1, opferSek: 1.1 });
  });
});
