/**
 * Altstand ohne Menschen-Stempel: ab dem Saisonwechsel nur der Aufstand gegen die Transferliste, sonst nichts. Seit 01.01. dazu die Backstage-Vorfälle (MENSCHEN_ALTSTAND).
 */
import { afterEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { menschenNachSpieltag } from "@/lib/season/menschen-nach-spieltag";
import { MENSCHEN_ALTSTAND, MENSCHEN_TEILE, menschenTeilAktiv, ruesteMenschenTeileNach, stempleMenschenRegel } from "@/lib/resolve/menschen-regel";

function altstand(saison = "season-2"): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  delete gs.seasonState.menschenRegel;
  gs.season = { ...gs.season, id: saison };
  gs.seasonState.seasonId = saison;
  return gs;
}

describe("Altstand: Aufstand ab dem Saisonwechsel", () => {
  afterEach(() => {
    delete process.env.OLY_MENSCHEN_AUS;
    delete process.env.OLY_MENSCHEN_NACHRUESTEN;
  });

  it("vor dem Saisonwechsel bleibt er ohne Stempel", () => {
    expect(stempleMenschenRegel(altstand("season-1")).seasonState.menschenRegel).toBeUndefined();
  });

  it("am Saisonwechsel kommt genau dieser Teil, auch in spaeteren Saisons nichts weiter", () => {
    const { gameState, neu } = ruesteMenschenTeileNach(altstand());
    expect(neu).toEqual([...MENSCHEN_ALTSTAND]);
    for (const teil of MENSCHEN_TEILE) expect(menschenTeilAktiv(gameState, teil)).toBe(MENSCHEN_ALTSTAND.includes(teil));
    const naechste = { ...gameState, season: { ...gameState.season, id: "season-3" }, seasonState: { ...gameState.seasonState, seasonId: "season-3" } };
    expect(ruesteMenschenTeileNach(naechste).neu).toEqual([]);
    expect(menschenTeilAktiv(stempleMenschenRegel(naechste), "liste-aufstand")).toBe(true);
  });

  it("die Menschen-Schritte nach dem Spieltag aendern daran nichts anderes", () => {
    const { gameState } = ruesteMenschenTeileNach(altstand());
    const nachher = menschenNachSpieltag(gameState, { saveId: "s", matchdayId: gameState.season.matchdayIds![0]! } as never);
    const { menschenGebucht: _g, ...rest } = nachher.seasonState;
    expect({ ...nachher, seasonState: rest }).toEqual(gameState);
  });

  it("die Schalter halten ihn draussen", () => {
    process.env.OLY_MENSCHEN_AUS = "liste-aufstand,backstage";
    expect(ruesteMenschenTeileNach(altstand()).neu).toEqual([]);
    delete process.env.OLY_MENSCHEN_AUS;
    process.env.OLY_MENSCHEN_NACHRUESTEN = "aus";
    expect(ruesteMenschenTeileNach(altstand()).neu).toEqual([]);
  });
});
