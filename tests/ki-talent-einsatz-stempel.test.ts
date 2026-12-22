import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiTalentEinsatzAktivFuer, kiTalentEinsatzFuer, kiTalentEinsatzSchalter, stempleKiTalentEinsatz, stempleKiTalentEinsatzNeuesSpiel } from "@/lib/resolve/ki-talent-einsatz";

const ENV = ["OLY_KI_TALENT_EINSATZ", "NEXT_PUBLIC_OLY_KI_TALENT_EINSATZ"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("ki-talent-einsatz: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kiTalentEinsatzSchalter()).toBe("neu");
    process.env.OLY_KI_TALENT_EINSATZ = "alt";
    expect(kiTalentEinsatzSchalter()).toBe("alt");
  });

  it("neues Spiel traegt die Herkunft neu, ist aktiv und idempotent", () => {
    const gs = stempleKiTalentEinsatzNeuesSpiel(spielstand());
    expect(gs.seasonState.kiTalentEinsatz).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kiTalentEinsatzAktivFuer(gs)).toBe(true);
    expect(stempleKiTalentEinsatzNeuesSpiel(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Herkunft bleibt alt (nur neue Spiele)", () => {
    const gs = stempleKiTalentEinsatz(spielstand(["md-1"]));
    expect(kiTalentEinsatzFuer(gs, "md-2")).toBe("alt");
    expect(kiTalentEinsatzAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg: alt-sofort schaltet sofort ab, alt wirkt ab dem naechsten gewerteten Spieltag", () => {
    const gs = stempleKiTalentEinsatzNeuesSpiel(spielstand());
    process.env.OLY_KI_TALENT_EINSATZ = "alt-sofort";
    expect(kiTalentEinsatzAktivFuer(gs)).toBe(false);
    process.env.OLY_KI_TALENT_EINSATZ = "alt";
    const spaeter = stempleKiTalentEinsatz({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiTalentEinsatzFuer(spaeter, "md-1")).toBe("neu");
    expect(kiTalentEinsatzFuer(spaeter, "md-2")).toBe("alt");
  });
});
