import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { transferGeldSofortFuer, transferGeldSofortSchalter, stempleTransferGeldSofort, stempleTransferGeldSofortNeuesSpiel } from "@/lib/resolve/transfer-geld-sofort";

const ENV = ["OLY_TRANSFER_GELD_SOFORT", "NEXT_PUBLIC_OLY_TRANSFER_GELD_SOFORT"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], saison = 1, rest: Record<string, unknown> = {}) {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: [`${id}-md-1`, `${id}-md-2`, `${id}-md-3`] },
    seasonState: {
      seasonId: id,
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: id, matchdayId })),
      ...rest,
    },
  } as never;
}

describe("transferGeldSofort: Stempel, nur neue Spiele, Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus/alt-sofort = alt", () => {
    expect(transferGeldSofortSchalter()).toBe("neu");
    process.env.OLY_TRANSFER_GELD_SOFORT = "alt";
    expect(transferGeldSofortSchalter()).toBe("alt");
    process.env.OLY_TRANSFER_GELD_SOFORT = "alt-sofort";
    expect(transferGeldSofortSchalter()).toBe("alt");
    process.env.OLY_TRANSFER_GELD_SOFORT = "irgendwas";
    expect(transferGeldSofortSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleTransferGeldSofortNeuesSpiel(spielstand());
    expect(gs.seasonState.transferGeldSofort).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleTransferGeldSofortNeuesSpiel(gs)).toBe(gs);
    expect(stempleTransferGeldSofort(gs)).toBe(gs);
    expect(transferGeldSofortFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_TRANSFER_GELD_SOFORT = "alt";
    const gs = stempleTransferGeldSofortNeuesSpiel(spielstand());
    expect(transferGeldSofortFuer(gs)).toBe("alt");
    delete process.env.OLY_TRANSFER_GELD_SOFORT;
    const spaeter = stempleTransferGeldSofort(spielstand([], 2, { transferGeldSofort: gs.seasonState.transferGeldSofort }));
    expect(transferGeldSofortFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.transferGeldSofort?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(transferGeldSofortFuer(gs)).toBe("alt");
      const gestempelt = stempleTransferGeldSofort(gs);
      expect(transferGeldSofortFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(transferGeldSofortFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.transferGeldSofort?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleTransferGeldSofortNeuesSpiel(spielstand());
    const s2 = stempleTransferGeldSofort(spielstand([], 2, { transferGeldSofort: s1.seasonState.transferGeldSofort }));
    expect(s2.seasonState.transferGeldSofort).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(transferGeldSofortFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleTransferGeldSofortNeuesSpiel(spielstand());
    process.env.OLY_TRANSFER_GELD_SOFORT = "alt";
    const zurueck = stempleTransferGeldSofort({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(transferGeldSofortFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(transferGeldSofortFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.transferGeldSofort?.ursprung).toBe("neu");
    delete process.env.OLY_TRANSFER_GELD_SOFORT;
    const wieder = stempleTransferGeldSofort({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(transferGeldSofortFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(transferGeldSofortFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleTransferGeldSofort(leer)).toBe(leer);
    expect(stempleTransferGeldSofortNeuesSpiel(leer)).toBe(leer);
  });
});
