import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vkWegAktivFuer, vkWegFuer, vkWegSchalter, stempleVkWeg, stempleVkWegNeuesSpiel } from "@/lib/resolve/vk-weg";

const ENV = ["OLY_VK_WEG", "NEXT_PUBLIC_OLY_VK_WEG"] as const;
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

describe("vkWeg: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(vkWegSchalter()).toBe("neu");
    process.env.OLY_VK_WEG = "alt";
    expect(vkWegSchalter()).toBe("alt");
    process.env.OLY_VK_WEG = "alt-sofort";
    expect(vkWegSchalter()).toBe("alt");
    process.env.OLY_VK_WEG = "irgendwas";
    expect(vkWegSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVkWegNeuesSpiel(spielstand());
    expect(gs.seasonState.vkWeg).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVkWegNeuesSpiel(gs)).toBe(gs);
    expect(stempleVkWeg(gs)).toBe(gs);
    expect(vkWegFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VK_WEG = "alt";
    const gs = stempleVkWegNeuesSpiel(spielstand());
    expect(vkWegFuer(gs)).toBe("alt");
    delete process.env.OLY_VK_WEG;
    const spaeter = stempleVkWeg(spielstand([], 2, { vkWeg: gs.seasonState.vkWeg }));
    expect(vkWegFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.vkWeg?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(vkWegFuer(gs)).toBe("alt");
      const gestempelt = stempleVkWeg(gs);
      expect(vkWegFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(vkWegFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.vkWeg?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVkWegNeuesSpiel(spielstand());
    const s2 = stempleVkWeg(spielstand([], 2, { vkWeg: s1.seasonState.vkWeg }));
    expect(s2.seasonState.vkWeg).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(vkWegFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVkWegNeuesSpiel(spielstand());
    process.env.OLY_VK_WEG = "alt";
    const zurueck = stempleVkWeg({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(vkWegFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(vkWegFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.vkWeg?.ursprung).toBe("neu");
    delete process.env.OLY_VK_WEG;
    const wieder = stempleVkWeg({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(vkWegFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(vkWegFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVkWeg(leer)).toBe(leer);
    expect(stempleVkWegNeuesSpiel(leer)).toBe(leer);
  });
});

describe("vkWeg: Abfrage und Notbremse", () => {
  afterEach(() => {
    for (const n of ENV) delete process.env[n];
  });

  it("neues Spiel ist aktiv, altes nicht, Notbremse alt-sofort schaltet sofort ab, ohne Spielstand nie aktiv", () => {
    const neu = stempleVkWegNeuesSpiel(spielstand());
    expect(vkWegAktivFuer(neu)).toBe(true);
    expect(vkWegAktivFuer(spielstand())).toBe(false);
    expect(vkWegAktivFuer(null)).toBe(false);
    process.env.OLY_VK_WEG = "alt-sofort";
    expect(vkWegAktivFuer(neu)).toBe(false);
  });
});
