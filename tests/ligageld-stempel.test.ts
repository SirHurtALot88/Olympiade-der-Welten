import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ligageldFuer, ligageldGilt, ligageldSchalter, stempleLigageld, stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";

const ENV = ["OLY_LIGAGELD", "NEXT_PUBLIC_OLY_LIGAGELD"] as const;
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

describe("ligageld: Stempel, nur neue Spiele, Rueckweg", () => {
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

  it("Schalter: leer = laufend (Bundesliga mit laufender Saison), wertung = nur Vorjahre, neu/preisgeld = Preisgeld, alt/aus/alt-sofort = alt", () => {
    expect(ligageldSchalter()).toBe("laufend");
    process.env.OLY_LIGAGELD = "alt";
    expect(ligageldSchalter()).toBe("alt");
    process.env.OLY_LIGAGELD = "alt-sofort";
    expect(ligageldSchalter()).toBe("alt");
    process.env.OLY_LIGAGELD = "neu";
    expect(ligageldSchalter()).toBe("neu");
    process.env.OLY_LIGAGELD = "Preisgeld";
    expect(ligageldSchalter()).toBe("neu");
    process.env.OLY_LIGAGELD = "irgendwas";
    expect(ligageldSchalter()).toBe("laufend");
    process.env.OLY_LIGAGELD = "laufend";
    expect(ligageldSchalter()).toBe("laufend");
    process.env.OLY_LIGAGELD = "wertung";
    expect(ligageldSchalter()).toBe("wertung");
    process.env.OLY_LIGAGELD = "vorjahre";
    expect(ligageldSchalter()).toBe("wertung");
  });

  it("ligageldGilt: nur alt gilt nicht", () => {
    expect(ligageldGilt("alt")).toBe(false);
    expect(ligageldGilt("neu")).toBe(true);
    expect(ligageldGilt("wertung")).toBe(true);
    expect(ligageldGilt("laufend")).toBe(true);
  });

  it("neues Spiel: Stempel laufend ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleLigageldNeuesSpiel(spielstand());
    expect(gs.seasonState.ligageld).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "laufend" }], ursprung: "laufend" });
    expect(stempleLigageldNeuesSpiel(gs)).toBe(gs);
    expect(stempleLigageld(gs)).toBe(gs);
    expect(ligageldFuer(gs, "season-1-md-1")).toBe("laufend");
  });

  it("neues Spiel mit Schalter wertung: Stempel wertung (nur Vorjahre) mit Marke wertung", () => {
    process.env.OLY_LIGAGELD = "wertung";
    const gs = stempleLigageldNeuesSpiel(spielstand());
    expect(gs.seasonState.ligageld).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "wertung" }], ursprung: "wertung" });
  });

  it("nur neue Spiele: ein wertung-Spiel schaltet nie auf laufend, auch wenn der Standard laufend heisst; ein Preisgeld-Spiel bleibt beim Preisgeld", () => {
    process.env.OLY_LIGAGELD = "wertung";
    const w1 = stempleLigageldNeuesSpiel(spielstand());
    process.env.OLY_LIGAGELD = "neu";
    const n1 = stempleLigageldNeuesSpiel(spielstand());
    delete process.env.OLY_LIGAGELD;
    expect(ligageldFuer(w1, "season-1-md-1")).toBe("wertung");
    const w2 = stempleLigageld(spielstand([], 2, { ligageld: w1.seasonState.ligageld }));
    expect(w2.seasonState.ligageld).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "wertung" }], ursprung: "wertung" });
    const n2 = stempleLigageld(spielstand([], 2, { ligageld: n1.seasonState.ligageld }));
    expect(ligageldFuer(n2, "season-2-md-1")).toBe("neu");
  });

  it("ein laufend-Spiel darf per Schalter auf wertung zurueck (ab dem naechsten gewerteten Spieltag)", () => {
    const gs = stempleLigageldNeuesSpiel(spielstand());
    process.env.OLY_LIGAGELD = "wertung";
    const zurueck = stempleLigageld({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(ligageldFuer(zurueck, "season-1-md-1")).toBe("laufend");
    expect(ligageldFuer(zurueck, "season-1-md-2")).toBe("wertung");
    expect(zurueck.seasonState.ligageld?.ursprung).toBe("laufend");
  });

  it("neues Spiel mit Schalter neu: Preisgeld-Stempel mit Marke neu (Rueckweg bleibt erhalten)", () => {
    process.env.OLY_LIGAGELD = "neu";
    const gs = stempleLigageldNeuesSpiel(spielstand());
    expect(gs.seasonState.ligageld).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(ligageldFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("ein Preisgeld-Spiel (Marke neu) schaltet nie auf wertung, auch wenn der Standard wertung heisst", () => {
    process.env.OLY_LIGAGELD = "neu";
    const s1 = stempleLigageldNeuesSpiel(spielstand());
    delete process.env.OLY_LIGAGELD;
    expect(ligageldFuer(s1, "season-1-md-1")).toBe("neu");
    const s2 = stempleLigageld(spielstand([], 2, { ligageld: s1.seasonState.ligageld }));
    expect(s2.seasonState.ligageld).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(ligageldFuer(s2, "season-2-md-1")).toBe("neu");
    expect(stempleLigageldNeuesSpiel(s2)).toBe(s2);
    const mitten = stempleLigageld({ ...s1, seasonState: { ...s1.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(ligageldFuer(mitten, "season-1-md-2")).toBe("neu");
  });

  it("ein laufend-Spiel darf per Schalter auf Preisgeld zurueck (ab dem naechsten gewerteten Spieltag) und wieder auf laufend", () => {
    const gs = stempleLigageldNeuesSpiel(spielstand());
    process.env.OLY_LIGAGELD = "neu";
    const zurueck = stempleLigageld({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(ligageldFuer(zurueck, "season-1-md-1")).toBe("laufend");
    expect(ligageldFuer(zurueck, "season-1-md-2")).toBe("neu");
    expect(zurueck.seasonState.ligageld?.ursprung).toBe("laufend");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_LIGAGELD = "alt";
    const gs = stempleLigageldNeuesSpiel(spielstand());
    expect(ligageldFuer(gs)).toBe("alt");
    delete process.env.OLY_LIGAGELD;
    const spaeter = stempleLigageld(spielstand([], 2, { ligageld: gs.seasonState.ligageld }));
    expect(ligageldFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.ligageld?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(ligageldFuer(gs)).toBe("alt");
      const gestempelt = stempleLigageld(gs);
      expect(ligageldFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(ligageldFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.ligageld?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt laufend fort (Marke wandert mit)", () => {
    const s1 = stempleLigageldNeuesSpiel(spielstand());
    const s2 = stempleLigageld(spielstand([], 2, { ligageld: s1.seasonState.ligageld }));
    expect(s2.seasonState.ligageld).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "laufend" }], ursprung: "laufend" });
    expect(ligageldFuer(s2, "season-2-md-1")).toBe("laufend");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleLigageldNeuesSpiel(spielstand());
    process.env.OLY_LIGAGELD = "alt";
    const zurueck = stempleLigageld({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(ligageldFuer(zurueck, "season-1-md-1")).toBe("laufend");
    expect(ligageldFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.ligageld?.ursprung).toBe("laufend");
    delete process.env.OLY_LIGAGELD;
    const wieder = stempleLigageld({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(ligageldFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(ligageldFuer(wieder, "season-1-md-3")).toBe("laufend");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleLigageld(leer)).toBe(leer);
    expect(stempleLigageldNeuesSpiel(leer)).toBe(leer);
  });
});
