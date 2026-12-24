import { describe, expect, it } from "vitest";

import type { GameInboxItem } from "@/lib/data/olyDataTypes";
import { baueModell, kennungenVon, zaehleUngelesen } from "@/lib/foundation/inbox-postfach";

const brief = (source: string, id: string, extra: Partial<GameInboxItem> = {}): GameInboxItem =>
  ({
    itemId: `${source}:${id}`,
    saveId: "s",
    seasonId: "season-1",
    matchday: "season-1-matchday-2",
    teamId: "T",
    playerId: id,
    category: "transfer",
    severity: "info",
    title: "Scouting-Fortschritt",
    description: `${id}: Wissen 25 %.`,
    targetView: "market",
    targetParams: { team: "T" },
    status: "open",
    source,
    createdAt: "2026-12-24T00:00:00.000Z",
    ...extra,
  }) as GameInboxItem;

const modell = (items: GameInboxItem[], ordner: "post" | "erledigt" = "post") =>
  baueModell({ items, gelesen: new Set(), ordner, absender: "alle", sortierung: "dring", nurUngelesen: false, spielerName: (id) => `Name ${id}` });

describe("Postfach: gleichartige Info-Briefe gebündelt", () => {
  const scouting = ["a", "b", "c", "d", "e"].map((id) => brief("scout_intel_pipeline", id));

  it("ab drei wird es eine Meldung; alle Briefe bleiben darin erhalten und die Zahlen passen zur Liste", () => {
    const m = modell(scouting);
    expect(m.alle).toHaveLength(1);
    expect(m.alle[0]!.item.title).toBe("Scouting: 5 Berichte sind genauer geworden");
    expect(m.alle[0]!.item.description).toBe("Name a, Name b, Name c, Name d und 1 weitere.");
    expect(kennungenVon(m.alle[0]!)).toEqual(scouting.map((b) => b.itemId));
    expect(m.zaehler).toMatchObject({ posteingang: 1, info: 1, ungelesen: 1, handeln: 0 });
    expect(zaehleUngelesen(scouting, new Set())).toBe(1);
  });

  it("zwei bleiben einzeln, Erledigtes und Warnungen auch", () => {
    expect(modell(scouting.slice(0, 2)).alle).toHaveLength(2);
    expect(zaehleUngelesen(scouting.slice(0, 2), new Set())).toBe(2);
    const laut = ["x", "y", "z"].map((id) => brief("ki_interesse", id, { severity: "warning" }));
    expect(modell(laut).alle).toHaveLength(3);
    const erledigt = ["x", "y", "z"].map((id) => brief("ki_interesse", id, { status: "done" }));
    expect(modell(erledigt, "erledigt").alle).toHaveLength(3);
  });

  it("andere Quellen und Teams werden nicht vermischt", () => {
    const transfers = ["f", "g", "h"].map((id, i) => brief("transfer_history", id, { title: i === 0 ? "Transfer gekauft" : "Transfer verkauft" }));
    const fremd = brief("scout_intel_pipeline", "q", { teamId: "U" });
    const pflicht = brief("ausfall_pflicht", "p", { severity: "critical" });
    const m = modell([pflicht, ...scouting, ...transfers, fremd]);
    expect(m.alle.map((e) => e.item.title)).toContain("Transfers: 1 Kauf, 2 Verkäufe");
    expect(m.alle).toHaveLength(4);
  });
});
