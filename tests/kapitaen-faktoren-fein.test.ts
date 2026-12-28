import { afterEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { kapitaenArenaZuschlagFuer } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import {
  kapitaenFeinFuer,
  kapitaenRegelFuerNeueSaison,
  kapitaenZuschlag,
  stempleKapitaenBeimAnlegen,
  stempleKapitaenNachLaden,
} from "@/lib/resolve/kapitaen-regel";

const basis = () => ({ season: { id: "s1" }, seasonState: { seasonId: "s1" } }) as unknown as GameState;

describe("Kapitän: nachgemessene Faktoren nur in neuen Spielen (28.12.)", () => {
  afterEach(() => {
    delete process.env.OLY_KAPITAEN_FAKTOREN;
  });

  it("neues Spiel bekommt 'fein' und behält es über den Saisonwechsel", () => {
    const neu = stempleKapitaenBeimAnlegen(basis());
    expect(kapitaenFeinFuer(neu)).toBe(true);
    expect(kapitaenRegelFuerNeueSaison("s2", neu.seasonState.kapitaenRegel).faktoren).toBe("fein");
  });

  it("laufender Spielstand bleibt bei den alten Werten, auch nach dem Saisonwechsel", () => {
    const alt = stempleKapitaenNachLaden(basis());
    expect(kapitaenFeinFuer(alt)).toBe(false);
    expect(kapitaenRegelFuerNeueSaison("s2", alt.seasonState.kapitaenRegel).faktoren).toBeUndefined();
  });

  it("Motor bucht die neuen Werte; Rückweg OLY_KAPITAEN_FAKTOREN=alt", () => {
    const neu = stempleKapitaenBeimAnlegen(basis());
    const mit = {
      ...neu,
      seasonState: { ...neu.seasonState, formkartenStaerke: { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }] } },
    } as unknown as GameState;
    const buche = (disciplineId: string) => kapitaenArenaZuschlagFuer({ gameState: mit, isCaptain: true, eignung: 100, disciplineId });
    expect(buche("i-spy")).toBe(10);
    expect(buche("fechten")).toBe(kapitaenZuschlag(100, "fechten", true));
    process.env.OLY_KAPITAEN_FAKTOREN = "alt";
    expect(buche("i-spy")).toBe(20);
    expect(kapitaenFeinFuer(stempleKapitaenBeimAnlegen(basis()))).toBe(false);
  });
});
