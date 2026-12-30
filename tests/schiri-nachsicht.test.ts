/** Regel SCHIRI_NACHSICHT (29.12.): erstes Vergehen oft nur Ermahnung, nur neue Spiele, mit Rueckweg; Motor und Server fuehren dieselbe Zahl. */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  SCHIRI_NACHSICHT_ANTEIL,
  schiriNachsichtFuer,
  stempleSchiriNachsicht,
  stempleSchiriNachsichtNeuesSpiel,
} from "@/lib/resolve/schiri-nachsicht";

const spiel = () => ({ season: { id: "season-1" }, seasonState: { seasonId: "season-1" } }) as unknown as GameState;

afterEach(() => {
  delete process.env.OLY_SCHIRI_NACHSICHT;
});

describe("schiri-nachsicht", () => {
  it("neues Spiel bekommt die Regel, ein laufendes nie", () => {
    const neu = stempleSchiriNachsichtNeuesSpiel(spiel());
    expect(schiriNachsichtFuer(neu)).toBe("neu");
    expect(stempleSchiriNachsicht(spiel()).seasonState.schiriNachsicht?.ursprung).toBeUndefined();
    expect(schiriNachsichtFuer(stempleSchiriNachsicht(spiel()))).toBe("alt");
  });

  it("Rueckweg: alt legt ohne Regel an, alt-sofort schaltet ein gestempeltes Spiel ab", () => {
    const neu = stempleSchiriNachsichtNeuesSpiel(spiel());
    process.env.OLY_SCHIRI_NACHSICHT = "alt";
    expect(schiriNachsichtFuer(stempleSchiriNachsichtNeuesSpiel(spiel()))).toBe("alt");
    process.env.OLY_SCHIRI_NACHSICHT = "alt-sofort";
    expect(arenaFormatByDisciplineId(neu, "md-1", "tdm")).not.toHaveProperty("schiriNachsicht");
  });

  it("der Motor fuehrt in Zeitfahren und TDM dieselbe Zahl", () => {
    for (const [datei, name] of [["61-14-zeitfahren-schiri", "ZF_SCHIRI_NACHSICHT"], ["82-05-tdm-schiri", "TDM_SCHIRI_NACHSICHT"]]) {
      const quelle = readFileSync(`arena-engine/${datei}.js`, "utf8");
      expect(Number(quelle.match(new RegExp(`const ${name}=([0-9.]+);`))?.[1])).toBe(SCHIRI_NACHSICHT_ANTEIL);
    }
  });
});
