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

  it("Rückblick, Moral, Rückkehrer, Kassenstürze und Sponsor-Geld werden je eine Zeile; Gelbes bleibt einzeln", () => {
    const drei = (source: string, extra: Partial<GameInboxItem> = {}) => ["1", "2", "3"].map((id) => brief(source, id, extra));
    const recap = drei("story:season_recap", { category: "news", title: "Die Deals des Fensters", teamId: null });
    const moral = drei("moral_gekippt", { category: "warning" });
    const moralLaut = brief("moral_gekippt", "laut", { category: "warning", severity: "warning" });
    const zurueck = drei("player_return", { category: "news" });
    const sturz = drei("baufreigabe", { category: "finance", playerId: null, title: "Vorstand: 2,1 C für Gebäude und Arena frei" });
    const sponsor = drei("story:sponsor_payout_log", { category: "news", playerId: null, title: "Schlagzeile: Sponsor-Meilenstein", description: "M-M: Sponsor-Auszahlung +0.6 (Saisonende)." });
    const m = modell([...recap, ...moral, moralLaut, ...zurueck, ...sturz, ...sponsor]);
    expect(m.alle.map((e) => e.item.title)).toEqual(
      expect.arrayContaining(["Saisonrückblick: 3 Schlagzeilen", "Moral gekippt: 3 Spieler", "Wieder einsetzbar: 3 Spieler", "Vorstand: 3 Kassenstürze", "Sponsor: 3 Auszahlungen"]),
    );
    expect(m.alle).toHaveLength(6);
    expect(m.alle.find((e) => e.item.source === "baufreigabe")!.item.description).toContain("2,1 C für Gebäude");
    expect(m.alle.find((e) => e.item.source === "story:sponsor_payout_log")!.item.description).toContain("+0,6 (Saisonende)");
  });
});

describe("Postfach: verfehlte Vorstandsziele als ein roter Brief", () => {
  const ziel = (id: string, extra: Partial<GameInboxItem> = {}) =>
    brief("team_season_objectives", id, {
      itemId: `board_objective_failed:s:season-1:T:${id}`,
      category: "task",
      severity: "critical",
      playerId: null,
      title: `Vorstandsziel verfehlt: ${id}`,
      targetParams: { team: "T", vertrauen: -0.4 },
      ...extra,
    });

  it("fasst sie zusammen, behält jedes Ziel und hält den Spieltag nicht auf", () => {
    const items = [ziel("A"), ziel("B"), ziel("C")];
    const m = modell(items);
    expect(m.alle).toHaveLength(1);
    expect(m.alle[0]!.item.title).toBe("3 Vorstandsziele verfehlt");
    expect(m.alle[0]!.item.description).toBe("A · B · C. Zusammen Vorstandsvertrauen −1,2.");
    expect(m.alle[0]!.item.severity).toBe("critical");
    expect(m.alle[0]!.haelt).toBe(false);
    expect(kennungenVon(m.alle[0]!)).toEqual(items.map((i) => i.itemId));
    expect(zaehleUngelesen(items, new Set())).toBe(1);
  });

  it("ein einzelnes Ziel und ein Sponsor-Ziel bleiben, wie sie sind", () => {
    const sponsor = ziel("S", { title: "Sponsor-Ziel verfehlt: S" });
    expect(modell([ziel("A"), sponsor]).alle.map((e) => e.item.title)).toEqual(["Vorstandsziel verfehlt: A", "Sponsor-Ziel verfehlt: S"]);
  });
});
