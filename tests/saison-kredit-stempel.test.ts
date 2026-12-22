import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  saisonKreditAktivFuer,
  saisonKreditFuer,
  saisonKreditSchalter,
  stempleSaisonKredit,
  stempleSaisonKreditNeuesSpiel,
} from "@/lib/resolve/saison-kredit";

const ENV = ["OLY_SAISON_KREDIT", "NEXT_PUBLIC_OLY_SAISON_KREDIT"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("saison-kredit: Stempel und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(saisonKreditSchalter()).toBe("neu");
    process.env.OLY_SAISON_KREDIT = "alt";
    expect(saisonKreditSchalter()).toBe("alt");
    process.env.OLY_SAISON_KREDIT = "irgendwas";
    expect(saisonKreditSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent, auch nach dem Laden", () => {
    const gs = stempleSaisonKreditNeuesSpiel(spielstand());
    expect(gs.seasonState.saisonKredit).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleSaisonKreditNeuesSpiel(gs)).toBe(gs);
    expect(stempleSaisonKredit(gs)).toBe(gs);
    expect(saisonKreditAktivFuer(gs)).toBe(true);
  });

  it("nur neue Spiele: ein laufender Spielstand bleibt alt, auch wenn der Server neu sagt", () => {
    const laufend = stempleSaisonKredit(spielstand(["md-1"]));
    expect(saisonKreditFuer(laufend, "md-2")).toBe("alt");
    expect(saisonKreditAktivFuer(laufend)).toBe(false);
    expect(stempleSaisonKreditNeuesSpiel(laufend).seasonState.saisonKredit?.ursprung).toBeUndefined();
  });

  it("Rueckweg: Schalter alt legt neue Spiele ohne Regel an, wirkt laufend ab dem naechsten Spieltag, alt-sofort sofort", () => {
    const gs = stempleSaisonKreditNeuesSpiel(spielstand());
    process.env.OLY_SAISON_KREDIT = "alt";
    expect(saisonKreditAktivFuer(stempleSaisonKreditNeuesSpiel(spielstand()))).toBe(false);
    const mitRueckweg = stempleSaisonKredit({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(saisonKreditFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(saisonKreditFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_SAISON_KREDIT = "alt-sofort";
    expect(saisonKreditAktivFuer(gs)).toBe(false);
  });

});
