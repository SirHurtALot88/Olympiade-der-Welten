import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { rehaVerletzungFuer, rehaVerletzungSchalter, stempleRehaVerletzung, stempleRehaVerletzungNeuesSpiel } from "@/lib/resolve/reha-verletzung";

const ENV = ["OLY_REHA_VERLETZUNG", "NEXT_PUBLIC_OLY_REHA_VERLETZUNG"] as const;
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

describe("rehaVerletzung: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(rehaVerletzungSchalter()).toBe("neu");
    process.env.OLY_REHA_VERLETZUNG = "alt";
    expect(rehaVerletzungSchalter()).toBe("alt");
    process.env.OLY_REHA_VERLETZUNG = "alt-sofort";
    expect(rehaVerletzungSchalter()).toBe("alt");
    process.env.OLY_REHA_VERLETZUNG = "irgendwas";
    expect(rehaVerletzungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleRehaVerletzungNeuesSpiel(spielstand());
    expect(gs.seasonState.rehaVerletzung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleRehaVerletzungNeuesSpiel(gs)).toBe(gs);
    expect(stempleRehaVerletzung(gs)).toBe(gs);
    expect(rehaVerletzungFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_REHA_VERLETZUNG = "alt";
    const gs = stempleRehaVerletzungNeuesSpiel(spielstand());
    expect(rehaVerletzungFuer(gs)).toBe("alt");
    delete process.env.OLY_REHA_VERLETZUNG;
    const spaeter = stempleRehaVerletzung(spielstand([], 2, { rehaVerletzung: gs.seasonState.rehaVerletzung }));
    expect(rehaVerletzungFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.rehaVerletzung?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(rehaVerletzungFuer(gs)).toBe("alt");
      const gestempelt = stempleRehaVerletzung(gs);
      expect(rehaVerletzungFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(rehaVerletzungFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.rehaVerletzung?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleRehaVerletzungNeuesSpiel(spielstand());
    const s2 = stempleRehaVerletzung(spielstand([], 2, { rehaVerletzung: s1.seasonState.rehaVerletzung }));
    expect(s2.seasonState.rehaVerletzung).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(rehaVerletzungFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleRehaVerletzungNeuesSpiel(spielstand());
    process.env.OLY_REHA_VERLETZUNG = "alt";
    const zurueck = stempleRehaVerletzung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(rehaVerletzungFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(rehaVerletzungFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.rehaVerletzung?.ursprung).toBe("neu");
    delete process.env.OLY_REHA_VERLETZUNG;
    const wieder = stempleRehaVerletzung({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(rehaVerletzungFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(rehaVerletzungFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleRehaVerletzung(leer)).toBe(leer);
    expect(stempleRehaVerletzungNeuesSpiel(leer)).toBe(leer);
  });
});

describe("rehaVerletzung: Notbremse und Battle-Pflicht", () => {
  it("Notbremse alt-sofort schaltet rehaVerletzungAktivFuer sofort aus, auch bei gestempeltem neu", async () => {
    const { rehaVerletzungAktivFuer, rehaVerletzungNotbremse } = await import("@/lib/resolve/reha-verletzung");
    const gs = stempleRehaVerletzungNeuesSpiel(spielstand());
    expect(rehaVerletzungAktivFuer(gs)).toBe(true);
    process.env.OLY_REHA_VERLETZUNG = "alt-sofort";
    try {
      expect(rehaVerletzungNotbremse()).toBe(true);
      expect(rehaVerletzungAktivFuer(gs)).toBe(false);
    } finally {
      delete process.env.OLY_REHA_VERLETZUNG;
    }
  });

  it("Manager-Spielstand bekommt kein neu", () => {
    const gs = stempleRehaVerletzungNeuesSpiel({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(rehaVerletzungFuer(gs)).toBe("alt");
  });
});

describe("rehaVerletzung: wirkt nur zusammen mit verletzungsFolgen", () => {
  it("rehaMinderungWirktFuer braucht beide Stempel auf `neu`, die Notbremse schaltet je einen ab", async () => {
    const { rehaMinderungWirktFuer } = await import("@/lib/resolve/reha-verletzung");
    const neu = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
    const mit = (rest: Record<string, unknown>) => spielstand([], 1, rest);
    expect(rehaMinderungWirktFuer(mit({ rehaVerletzung: neu, verletzungsFolgen: neu }))).toBe(true);
    expect(rehaMinderungWirktFuer(mit({ rehaVerletzung: neu }))).toBe(false);
    expect(rehaMinderungWirktFuer(mit({ verletzungsFolgen: neu }))).toBe(false);
    expect(rehaMinderungWirktFuer(null)).toBe(false);
    process.env.OLY_REHA_VERLETZUNG = "alt-sofort";
    try {
      expect(rehaMinderungWirktFuer(mit({ rehaVerletzung: neu, verletzungsFolgen: neu }))).toBe(false);
    } finally {
      delete process.env.OLY_REHA_VERLETZUNG;
    }
    process.env.OLY_VERLETZUNG_FOLGEN = "alt-sofort";
    try {
      expect(rehaMinderungWirktFuer(mit({ rehaVerletzung: neu, verletzungsFolgen: neu }))).toBe(false);
    } finally {
      delete process.env.OLY_VERLETZUNG_FOLGEN;
    }
  });
});
