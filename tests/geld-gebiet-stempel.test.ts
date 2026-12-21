import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { geldGebietWirktFuer, lohnGebietAufschlag, lohnGebietHoeheVon, lohnHoeheVon, lohnKlassenRelativFuer, lohnNiveauStart, LOHN_GEBIET } from "@/lib/contracts/gehaltskurve";
import { stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";
import { stempleLohnUntenNeuesSpiel } from "@/lib/resolve/lohn-unten";
import { stempleLohnGebietNeuesSpiel } from "@/lib/resolve/lohn-gebiet";
import { stempleAuslandGeldNeuesSpiel } from "@/lib/resolve/ausland-geld";
import { auslandGeldTeile } from "@/lib/schatten/auslands-geld";
import { mitLohnKurve, tvVielfachesVon } from "@/lib/schatten/schatten-kern";
import { AUSLAND_TV_GEBIET, AUSLAND_TV_VIELFACHES } from "@/lib/schatten/schatten-parameter";
import { geldGebietFuer, geldGebietSchalter, stempleGeldGebiet, stempleGeldGebietNeuesSpiel } from "@/lib/resolve/geld-gebiet";

const ENV = ["OLY_GELD_GEBIET", "NEXT_PUBLIC_OLY_GELD_GEBIET"] as const;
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

describe("geldGebiet: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(geldGebietSchalter()).toBe("neu");
    process.env.OLY_GELD_GEBIET = "alt";
    expect(geldGebietSchalter()).toBe("alt");
    process.env.OLY_GELD_GEBIET = "alt-sofort";
    expect(geldGebietSchalter()).toBe("alt");
    process.env.OLY_GELD_GEBIET = "irgendwas";
    expect(geldGebietSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleGeldGebietNeuesSpiel(spielstand());
    expect(gs.seasonState.geldGebiet).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleGeldGebietNeuesSpiel(gs)).toBe(gs);
    expect(stempleGeldGebiet(gs)).toBe(gs);
    expect(geldGebietFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_GELD_GEBIET = "alt";
    const gs = stempleGeldGebietNeuesSpiel(spielstand());
    expect(geldGebietFuer(gs)).toBe("alt");
    delete process.env.OLY_GELD_GEBIET;
    const spaeter = stempleGeldGebiet(spielstand([], 2, { geldGebiet: gs.seasonState.geldGebiet }));
    expect(geldGebietFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.geldGebiet?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(geldGebietFuer(gs)).toBe("alt");
      const gestempelt = stempleGeldGebiet(gs);
      expect(geldGebietFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(geldGebietFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.geldGebiet?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleGeldGebietNeuesSpiel(spielstand());
    const s2 = stempleGeldGebiet(spielstand([], 2, { geldGebiet: s1.seasonState.geldGebiet }));
    expect(s2.seasonState.geldGebiet).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(geldGebietFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleGeldGebietNeuesSpiel(spielstand());
    process.env.OLY_GELD_GEBIET = "alt";
    const zurueck = stempleGeldGebiet({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(geldGebietFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(geldGebietFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.geldGebiet?.ursprung).toBe("neu");
    delete process.env.OLY_GELD_GEBIET;
    const wieder = stempleGeldGebiet({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(geldGebietFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(geldGebietFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleGeldGebiet(leer)).toBe(leer);
    expect(stempleGeldGebietNeuesSpiel(leer)).toBe(leer);
  });
});


describe("geldGebiet: TV-Geld, Aufschlag und Start-Hoehe je Gebiet", () => {
  const spieler = (id: string, mw: number) => ({ id, name: id, marketValue: mw, salary: mw * 0.3, expectedSalary: mw * 0.3 }) as never;
  const liste = [5, 10, 15, 20, 30, 40, 60, 80].map((mw) => spieler(`p${mw}`, mw));
  const neuesSpiel = (mitGeld: boolean, mitLohnGebiet = true) => {
    let gs = stempleLohnUntenNeuesSpiel(stempleLohnKlassenNeuesSpiel({ ...(spielstand() as object), players: liste, rosters: [], teams: [] } as never) as never);
    if (mitLohnGebiet) gs = stempleLohnGebietNeuesSpiel(gs);
    if (mitGeld) gs = stempleAuslandGeldNeuesSpiel(gs);
    return stempleGeldGebietNeuesSpiel(gs);
  };

  it("wirkt nur zusammen mit Lohn je Gebiet UND Ausland-Geld; Rueckweg und Notbremse schalten ab", () => {
    expect(geldGebietWirktFuer(neuesSpiel(true))).toBe(true);
    expect(geldGebietWirktFuer(neuesSpiel(false))).toBe(false);
    expect(geldGebietWirktFuer(neuesSpiel(true, false))).toBe(false);
    process.env.OLY_GELD_GEBIET = "alt-sofort";
    try {
      expect(geldGebietWirktFuer(neuesSpiel(true))).toBe(false);
    } finally {
      delete process.env.OLY_GELD_GEBIET;
    }
  });

  it("TV-Vielfache: Endmodell nur mit dem Schalter, Brumeval und Vesperia unter unserem TV-Geld", () => {
    expect(AUSLAND_TV_GEBIET).toEqual({ AUR: 3.3, SOL: 2.0, BRU: 0.55, VES: 0.3 });
    expect(mitLohnKurve(null, () => tvVielfachesVon("AUR"), false, true, false, true)).toBe(3.3);
    expect(mitLohnKurve(null, () => tvVielfachesVon("VES"), false, true, false, true)).toBe(0.3);
    // ohne Schalter oder ohne Ausland-Geld die alten Vielfachen
    expect(mitLohnKurve(null, () => tvVielfachesVon("AUR"), false, true, false, false)).toBe(AUSLAND_TV_VIELFACHES.AUR);
    expect(mitLohnKurve(null, () => tvVielfachesVon("AUR"), false, false, false, true)).toBe(AUSLAND_TV_VIELFACHES.AUR);
    expect(tvVielfachesVon("AUR")).toBe(AUSLAND_TV_VIELFACHES.AUR);
    expect(AUSLAND_TV_GEBIET.BRU).toBeLessThan(1);
    expect(AUSLAND_TV_GEBIET.VES).toBeLessThan(AUSLAND_TV_GEBIET.BRU);
  });

  it("TV-Geld in der Rechnung folgt dem Vielfachen; Sponsoren und Puffer bleiben fuer alle gleich", () => {
    const teile = (k: "AUR" | "VES", v?: number) => auslandGeldTeile({ kontinent: k, liga: 1, n1: 20, n2: 20, gewicht: 1, summeGewicht: 20, faktor: 1, tvVielfaches: v });
    const aur = teile("AUR", AUSLAND_TV_GEBIET.AUR);
    const ves = teile("VES", AUSLAND_TV_GEBIET.VES);
    expect(aur.tv / ves.tv).toBeCloseTo(AUSLAND_TV_GEBIET.AUR / AUSLAND_TV_GEBIET.VES, 1);
    expect(aur.sponsor).toBeCloseTo(ves.sponsor, 9);
    expect(aur.puffer).toBeCloseTo(ves.puffer, 9);
    // ohne Angabe das alte Vielfache des Kontinents
    expect(teile("VES").tv / teile("AUR").tv).toBeCloseTo(AUSLAND_TV_VIELFACHES.VES / AUSLAND_TV_VIELFACHES.AUR, 1);
  });

  it("Aufschlag nach festem Geld: Olympiade 1, Aurelien am hoechsten, Vesperia am tiefsten, nicht 1:1", () => {
    expect(lohnGebietAufschlag("OLY", true)).toBe(1);
    const a = (g: "AUR" | "SOL" | "BRU" | "VES") => lohnGebietAufschlag(g, true);
    expect(a("AUR")).toBeGreaterThan(a("SOL"));
    expect(a("SOL")).toBeGreaterThan(1);
    expect(a("BRU")).toBeLessThan(1);
    expect(a("VES")).toBeLessThan(a("BRU"));
    expect(a("AUR")).toBeLessThan(AUSLAND_TV_GEBIET.AUR);
    expect(a("AUR")).toBeGreaterThan(1.3);
    expect(a("AUR")).toBeLessThan(1.5);
  });

  it("Start-Hoehen aus der Eichung: Olympiade 1, die Kontinente darunter (Spielkurve, nicht die Modell-Hoehen), reiche Gebiete am tiefsten", () => {
    expect(LOHN_GEBIET.start.OLY).toBe(1);
    for (const g of ["AUR", "SOL", "BRU", "VES"] as const) {
      expect(LOHN_GEBIET.start[g]).toBeGreaterThan(0.5);
      expect(LOHN_GEBIET.start[g]).toBeLessThan(0.85);
    }
    expect(LOHN_GEBIET.start.AUR).toBeLessThanOrEqual(LOHN_GEBIET.start.SOL);
  });

  it("Start-Hoehe: ohne Buch die Werte aus LOHN_GEBIET.start, mit Buch das Buch; ohne Stempel 1", () => {
    const alt = LOHN_GEBIET.start;
    const gemerktStart = { ...alt };
    Object.assign(alt, { OLY: 1, AUR: 1.2, SOL: 1.1, BRU: 0.9, VES: 0.8 });
    try {
      const gs = neuesSpiel(true);
      expect(lohnGebietHoeheVon(gs, "AUR")).toBeCloseTo(1.2, 9);
      expect(lohnGebietHoeheVon(gs, "VES")).toBeCloseTo(0.8, 9);
      expect(lohnHoeheVon(gs)).toBe(1);
      const mitBuch = { ...gs, seasonState: { ...gs.seasonState, lohnNiveau: { saison: "season-1", niveau: lohnNiveauStart(), hoehe: 0.9, hoeheGebiet: { AUR: 1.3, SOL: 1, BRU: 0.8, VES: 1 } } } } as never;
      expect(lohnGebietHoeheVon(mitBuch, "AUR")).toBe(1.3);
      expect(lohnHoeheVon(mitBuch)).toBe(0.9);
      // Wirkung auf den Auslandsfaktor: Start-Hoehe mal Aufschlag nach festem Geld
      expect(lohnKlassenRelativFuer(gs)!(80, "AUR")).toBeCloseTo(1.2 * lohnGebietAufschlag("AUR", true), 6);
      // ohne Ausland-Geld (kein geldGebiet): Start 1 und alter Aufschlag
      const ohne = neuesSpiel(false);
      expect(lohnGebietHoeheVon(ohne, "AUR")).toBe(1);
      expect(lohnKlassenRelativFuer(ohne)!(80, "AUR")).toBeCloseTo(lohnGebietAufschlag("AUR", false), 6);
    } finally {
      Object.assign(alt, gemerktStart);
    }
  });
});
