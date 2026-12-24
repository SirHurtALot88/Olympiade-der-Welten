/**
 * „Selbst kaufen“ (24.12.): ein liegengebliebener KI-Lauf (Server-Neustart) wird von der naechsten Abfrage fortgesetzt —
 * aber nur, wenn wirklich niemand mehr mitspielt, und je Verlaufsstand nur einmal (keine Schleife bei Dauerfehler).
 */
import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { istHintergrundLaufAktiv, setzeLiegengebliebenenLaufFort } from "@/lib/draft/liga-draft-dienst";
import type { PersistenceService } from "@/lib/persistence/types";

const persistence = { getSaveById: () => null } as unknown as PersistenceService;

function stand(input: { status?: string; verlauf?: number; menschStatus?: string; startWahl?: string } = {}): GameState {
  return {
    season: { id: "season-1" },
    seasonState: {
      ligaDraft: {
        saisonId: "season-1",
        status: input.status ?? "laeuft",
        verlauf: Array.from({ length: input.verlauf ?? 40 }, () => ({ art: "pick", teamId: "A-A" })),
        teams: {
          "M-M": { art: "mensch", status: input.menschStatus ?? "nachzug", startWahl: input.startWahl ?? "selbst" },
          "A-A": { art: "ki", status: "aktiv" },
        },
      },
    },
  } as unknown as GameState;
}

/** Der Lauf macht vor dem ersten Happen eine Pause: warten, bis er wirklich vorbei ist, statt eine feste Zeit. */
const laufVorbei = (saveId: string) => vi.waitFor(() => expect(istHintergrundLaufAktiv(saveId)).toBe(false), { timeout: 5000 });

const rufe = (saveId: string, gameState: GameState) => setzeLiegengebliebenenLaufFort({ persistence, saveId, gameState, logPrefix: "[test]" });

describe("Liegengebliebener KI-Lauf", () => {
  it("setzt fort, wenn die KI dran ist und kein Mensch mehr mitspielt — je Stand einmal", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(rufe("a", stand())).toBe(true);
    await laufVorbei("a");
    expect(rufe("a", stand())).toBe(false);
    expect(rufe("a", stand({ verlauf: 41 }))).toBe(true);
    await laufVorbei("a");
  });

  it("laesst die Finger weg bei fertigem Draft, ohne ersten Pick, offener Wahl oder mitspielendem Menschen", () => {
    expect(rufe("b", stand({ status: "nachzug" }))).toBe(false);
    expect(rufe("b", stand({ verlauf: 0 }))).toBe(false);
    expect(rufe("b", stand({ startWahl: "offen", menschStatus: "aktiv" }))).toBe(false);
    expect(rufe("b", stand({ startWahl: "spielen", menschStatus: "aktiv" }))).toBe(false);
  });
});
