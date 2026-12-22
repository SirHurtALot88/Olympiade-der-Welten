import { describe, expect, it } from "vitest";

import type { GameInboxItem } from "@/lib/data/olyDataTypes";
import { baueModell, kennungenVon, zaehleUngelesen, zaehleUngelesenFuerTeams, TRAININGSWUNSCH_SAMMEL_QUELLE } from "@/lib/foundation/inbox-postfach";

const wunsch = (playerId: string, extra: Partial<GameInboxItem> = {}): GameInboxItem =>
  ({
    itemId: `player_training_wish:s:season-1:T:${playerId}:hart`,
    saveId: "s",
    seasonId: "season-1",
    matchday: "season-1-matchday-2",
    teamId: "T",
    playerId,
    category: "training",
    severity: "info",
    title: "Trainingswunsch: hart",
    description: `${playerId} wünscht hartes Training (aktuell mittel).`,
    targetView: "trainingCompact",
    targetParams: { team: "T", player: playerId, wunsch: "hart", aktuell: "mittel" },
    status: "open",
    source: "player_training_wish",
    createdAt: "2026-12-22T00:00:00.000Z",
    ...extra,
  }) as GameInboxItem;

const pflicht = { ...wunsch("x"), itemId: "ausfall:x", source: "ausfall_pflicht", severity: "critical", title: "Verletzt", targetParams: { art: "verletzung" } } as GameInboxItem;

const modell = (items: GameInboxItem[]) =>
  baueModell({ items, gelesen: new Set(), ordner: "post", absender: "alle", sortierung: "dring", nurUngelesen: false, spielerName: (id) => `Name ${id}` });

describe("Postfach: Trainingswünsche gebündelt", () => {
  it("aus drei Wünschen wird eine Meldung mit allen Namen, Ziel Training; die Pflicht-Meldung bleibt einzeln", () => {
    const m = modell([pflicht, wunsch("a"), wunsch("b"), wunsch("c")]);
    expect(m.alle).toHaveLength(2);
    const sammel = m.alle.find((e) => e.item.source === TRAININGSWUNSCH_SAMMEL_QUELLE)!;
    expect(sammel.item.title).toBe("Trainingswünsche: 3 Spieler");
    expect(sammel.item.description).toContain("Hartes Training: Name a, Name b, Name c.");
    expect(sammel.item.targetView).toBe("trainingCompact");
    expect(sammel.absender).toBe("kabine");
    expect(kennungenVon(sammel)).toEqual(["a", "b", "c"].map((id) => `player_training_wish:s:season-1:T:${id}:hart`));
    expect(m.zaehler.handeln).toBe(m.haelt.length + m.vorher.length);
    expect(m.zaehler.ungelesen).toBe(2);
    expect(zaehleUngelesen([pflicht, wunsch("a"), wunsch("b"), wunsch("c")], new Set())).toBe(2);
    // Zahl an der Icon-Schiene = Zahl im Postfach.
    expect(zaehleUngelesenFuerTeams([pflicht, wunsch("a"), wunsch("b"), wunsch("c")], ["T"], new Set())).toBe(2);
  });

  it("ein einzelner Wunsch bleibt wie er ist, erledigte bleiben einzeln", () => {
    expect(modell([wunsch("a")]).alle[0]!.item.source).toBe("player_training_wish");
    const erledigt = baueModell({ items: [wunsch("a", { status: "done" }), wunsch("b", { status: "done" })], gelesen: new Set(), ordner: "erledigt", absender: "alle", sortierung: "dring", nurUngelesen: false });
    expect(erledigt.alle).toHaveLength(2);
  });
});
