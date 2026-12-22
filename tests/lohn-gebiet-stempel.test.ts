import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gehaltskurveFaktorFuer, lohnGebietAbstand, lohnGebietAufschlag, lohnGebietNachziehen, lohnGebietWirktFuer, lohnKlassenRelativFuer, lohnNiveauStart, lohnUntenFaktor, LOHN_GEBIET, LOHN_UNTEN } from "@/lib/contracts/gehaltskurve";
import { stempleLohnUntenNeuesSpiel } from "@/lib/resolve/lohn-unten";
import { gehaltZiel } from "@/lib/schatten/schatten-kern";
import { GELDKRAFT_WELT } from "@/lib/schatten/schatten-parameter";
import { mitLohnKlassen } from "@/lib/schatten/schatten-lohn";
import { stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";
import { aktualisiereLohnKlassen } from "@/lib/contracts/lohn-klassen-spielstand";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { lohnGebietFuer, lohnGebietSchalter, stempleLohnGebiet, stempleLohnGebietNeuesSpiel } from "@/lib/resolve/lohn-gebiet";

const ENV = ["OLY_LOHN_GEBIET", "NEXT_PUBLIC_OLY_LOHN_GEBIET"] as const;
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

describe("lohnGebiet: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(lohnGebietSchalter()).toBe("neu");
    process.env.OLY_LOHN_GEBIET = "alt";
    expect(lohnGebietSchalter()).toBe("alt");
    process.env.OLY_LOHN_GEBIET = "alt-sofort";
    expect(lohnGebietSchalter()).toBe("alt");
    process.env.OLY_LOHN_GEBIET = "irgendwas";
    expect(lohnGebietSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleLohnGebietNeuesSpiel(spielstand());
    expect(gs.seasonState.lohnGebiet).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleLohnGebietNeuesSpiel(gs)).toBe(gs);
    expect(stempleLohnGebiet(gs)).toBe(gs);
    expect(lohnGebietFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_LOHN_GEBIET = "alt";
    const gs = stempleLohnGebietNeuesSpiel(spielstand());
    expect(lohnGebietFuer(gs)).toBe("alt");
    delete process.env.OLY_LOHN_GEBIET;
    const spaeter = stempleLohnGebiet(spielstand([], 2, { lohnGebiet: gs.seasonState.lohnGebiet }));
    expect(lohnGebietFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.lohnGebiet?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(lohnGebietFuer(gs)).toBe("alt");
      const gestempelt = stempleLohnGebiet(gs);
      expect(lohnGebietFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(lohnGebietFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.lohnGebiet?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleLohnGebietNeuesSpiel(spielstand());
    const s2 = stempleLohnGebiet(spielstand([], 2, { lohnGebiet: s1.seasonState.lohnGebiet }));
    expect(s2.seasonState.lohnGebiet).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(lohnGebietFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleLohnGebietNeuesSpiel(spielstand());
    process.env.OLY_LOHN_GEBIET = "alt";
    const zurueck = stempleLohnGebiet({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(lohnGebietFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(lohnGebietFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.lohnGebiet?.ursprung).toBe("neu");
    delete process.env.OLY_LOHN_GEBIET;
    const wieder = stempleLohnGebiet({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(lohnGebietFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(lohnGebietFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleLohnGebiet(leer)).toBe(leer);
    expect(stempleLohnGebietNeuesSpiel(leer)).toBe(leer);
  });
});

describe("lohnGebiet: Regler je Gebiet, Aufschlag, Boden", () => {
  it("Abstand: je Liga Mittel minus Soll, beide gleich gewichtet", () => {
    expect(lohnGebietAbstand("AUR", [17, 16], [14, 15])).toBeCloseTo(0, 9);
    expect(lohnGebietAbstand("OLY", [12, 12], [12, 12])).toBeCloseTo(-2, 9);
    expect(lohnGebietAbstand("VES", [], [13, 13])).toBeCloseTo(0, 9);
    expect(lohnGebietAbstand("BRU", [], [])).toBe(0);
  });

  it("Nachziehen: Totzone bleibt (bis auf die Feder), zu klein sinkt, zu gross steigt, Kassen-Waechter bremst", () => {
    const feder = (f: number) => Math.pow(f, 1 - LOHN_GEBIET.feder);
    expect(lohnGebietNachziehen(1, 0.3, 0)).toBeCloseTo(1, 9);
    expect(lohnGebietNachziehen(1.2, 0, 0)).toBeCloseTo(feder(1.2), 9);
    expect(lohnGebietNachziehen(1, -1, 0)).toBeCloseTo(feder(1 - LOHN_GEBIET.schritt), 9);
    expect(lohnGebietNachziehen(1, 1, 0)).toBeCloseTo(feder(1 + LOHN_GEBIET.schritt), 9);
    // Ueber 10 % im Minus: nicht mehr anheben; ueber 20 %: senken, auch bei vollem Kader.
    expect(lohnGebietNachziehen(1, 1, 0.15)).toBeCloseTo(1, 9);
    expect(lohnGebietNachziehen(1, 1, 0.25)).toBeCloseTo(feder(1 - LOHN_GEBIET.schritt), 9);
    // Keine Kappen: haelt der Mangel an, sinkt es weiter, nie auf 0.
    let h = 1;
    for (let i = 0; i < 200; i++) h = lohnGebietNachziehen(h, -3, 0);
    expect(h).toBeGreaterThan(0);
    expect(h).toBeLessThan(0.7);
    expect(lohnGebietNachziehen(Number.NaN, 0, 0)).toBeCloseTo(1, 9);
  });

  it("Aufschlag nach Geld: Olympiade 1, Aurelien rund +25 %, nicht 1:1 mit dem Geld", () => {
    expect(lohnGebietAufschlag("OLY")).toBe(1);
    expect(lohnGebietAufschlag("AUR")).toBeGreaterThan(1.2);
    expect(lohnGebietAufschlag("AUR")).toBeLessThan(1.3);
    expect(lohnGebietAufschlag("AUR")).toBeLessThan(GELDKRAFT_WELT.AUR);
    expect(lohnGebietAufschlag("SOL")).toBeLessThan(lohnGebietAufschlag("AUR"));
    expect(lohnGebietAufschlag("VES")).toBeLessThan(lohnGebietAufschlag("BRU"));
  });

  it("Boden 0,40 nur mit Stempel; Stars unveraendert", () => {
    expect(lohnUntenFaktor(10, LOHN_GEBIET.boden)).toBeCloseTo(0.4, 9);
    expect(lohnUntenFaktor(10)).toBeCloseTo(LOHN_UNTEN.boden, 9);
    expect(lohnUntenFaktor(60, LOHN_GEBIET.boden)).toBe(1);
    expect(LOHN_GEBIET.boden).toBeLessThan(LOHN_UNTEN.boden);
  });

  it("Gehalt neuer Vertraege: mit lohnGebiet billiger unten, oben gleich; ohne Stempel wie vorher", () => {
    const spieler = (id: string, mw: number) => ({ id, name: id, marketValue: mw, salary: mw * 0.3, expectedSalary: mw * 0.3 }) as never;
    const liste = [5, 10, 15, 20, 30, 40, 60, 80].map((mw) => spieler(`p${mw}`, mw));
    const basis = { ...(spielstand() as object), players: liste, rosters: [], teams: [] } as never;
    const mitUnten = stempleLohnUntenNeuesSpiel(stempleLohnKlassenNeuesSpiel(basis as never) as never);
    const ohne = gehaltskurveFaktorFuer(mitUnten, liste[1]);
    const mitGebiet = gehaltskurveFaktorFuer(stempleLohnGebietNeuesSpiel(mitUnten), liste[1]);
    expect(mitGebiet / ohne).toBeCloseTo(0.4 / LOHN_UNTEN.boden, 6);
    expect(gehaltskurveFaktorFuer(stempleLohnGebietNeuesSpiel(mitUnten), liste[7]!)).toBeCloseTo(gehaltskurveFaktorFuer(mitUnten, liste[7]!), 9);
    // ohne Lohnklassen wirkt lohnGebiet nicht
    expect(lohnGebietWirktFuer(stempleLohnGebietNeuesSpiel(basis as never))).toBe(false);
    expect(lohnGebietWirktFuer(stempleLohnGebietNeuesSpiel(mitUnten))).toBe(true);
    process.env.OLY_LOHN_GEBIET = "alt-sofort";
    try {
      expect(lohnGebietWirktFuer(stempleLohnGebietNeuesSpiel(mitUnten))).toBe(false);
    } finally {
      delete process.env.OLY_LOHN_GEBIET;
    }
  });

  it("Auslandsfaktor: je Kontinent eigene Hoehe mal Aufschlag, ohne Kontinent die allgemeine Hoehe; gehaltZiel rechnet keine zweite Geldkraft", () => {
    const spieler = (id: string, mw: number) => ({ id, name: id, marketValue: mw, salary: mw * 0.3, expectedSalary: mw * 0.3 }) as never;
    const liste = [5, 10, 15, 20, 30, 40, 60, 80].map((mw) => spieler(`p${mw}`, mw));
    const basis = stempleLohnGebietNeuesSpiel(stempleLohnUntenNeuesSpiel(stempleLohnKlassenNeuesSpiel({ ...(spielstand() as object), players: liste, rosters: [], teams: [] } as never) as never));
    const mitBuch = { ...basis, seasonState: { ...basis.seasonState, lohnNiveau: { saison: "season-1", niveau: lohnNiveauStart(), hoehe: 0.9, hoeheGebiet: { AUR: 1.3, SOL: 1, BRU: 0.8, VES: 1 } } } } as never;
    const kurve = lohnKlassenRelativFuer(mitBuch)!;
    expect(kurve(80)).toBeCloseTo(0.9, 6);
    expect(kurve(80, "AUR")).toBeCloseTo(1.3 * lohnGebietAufschlag("AUR"), 6);
    expect(kurve(80, "BRU")).toBeCloseTo(0.8 * lohnGebietAufschlag("BRU"), 6);
    const mit = mitLohnKlassen(mitBuch, () => gehaltZiel(80, "AUR"));
    expect(mit).toBeCloseTo(0.22 * 80 * 1.3 * lohnGebietAufschlag("AUR") * lohnUntenFaktor(80), 6);
    // ohne Stempel: wie bisher (allgemeine Hoehe, Weltpreis-Aufschlag des Kerns)
    const alt = { ...mitBuch, seasonState: { ...(mitBuch as { seasonState: object }).seasonState, lohnGebiet: undefined } } as never;
    expect(lohnKlassenRelativFuer(alt)!(80, "AUR")).toBeCloseTo(0.9, 6);
  });
});

describe("lohnGebiet: Saisonende, jedes Gebiet liest nur seine Klubs", () => {
  it("zu kleine Kader in Aurelien senken nur Aurelien, volle Kader in Vesperia heben nur Vesperia; Olympiade bleibt (Totzone), Kontrollwerte im Buch, einmal je Saison", () => {
    const spieler = (id: string, mw: number) => ({ id, marketValue: mw, displayMarketValue: mw, salaryDemand: mw * 0.3, displaySalary: mw * 0.3 }) as never;
    const roh = {
      ...(spielstand() as object),
      players: Array.from({ length: 80 }, (_, i) => spieler(`p${i}`, 10 + i)),
      teams: [{ teamId: "t1", cash: 10 }, { teamId: "t2", cash: 10 }],
      teamIdentities: [],
      rosters: Array.from({ length: 28 }, (_, i) => ({ teamId: i < 14 ? "t1" : "t2", playerId: `p${i}`, salary: 3 })),
    };
    const gs = stempleLohnGebietNeuesSpiel(stempleLohnUntenNeuesSpiel(stempleLohnKlassenNeuesSpiel(roh as never) as never));
    const ids = (k: string, liga: number) => SCHATTEN_STAMM.filter((s) => s.kontinent === k && s.ligaStufe === liga).map((s) => s.id);
    const mitKader = (k: string, liga: 1 | 2, n: number) => ids(k, liga).map((id) => ({ id, k, liga, kasse: 5, spieler: Array.from({ length: n }, (_, j) => ({ p: `${id}-${j}`, g: 3, e: 3 })) }));
    const welt = {
      teams: [
        ...mitKader("AUR", 1, 11), ...mitKader("AUR", 2, 11),
        ...mitKader("SOL", 1, 16), ...mitKader("SOL", 2, 14),
        ...mitKader("BRU", 1, 12), ...mitKader("BRU", 2, 12),
        ...mitKader("VES", 1, 14), ...mitKader("VES", 2, 14),
      ],
    };
    const mitWelt = { ...gs, schattenWelt: welt } as never;
    const neu = aktualisiereLohnKlassen(mitWelt) as never as { seasonState: { lohnNiveau: { hoehe: number; hoeheGebiet: Record<string, number>; gebietAbstand: Record<string, number>; gebietNot: Record<string, number> } } };
    const b = neu.seasonState.lohnNiveau;
    const feder = (f: number) => Math.pow(f, 1 - LOHN_GEBIET.feder);
    expect(b.hoeheGebiet.AUR).toBeCloseTo(feder(1 - LOHN_GEBIET.schritt), 5);
    expect(b.hoeheGebiet.VES).toBeCloseTo(feder(1 + LOHN_GEBIET.schritt), 5);
    expect(b.hoeheGebiet.BRU).toBeCloseTo(1, 5);
    expect(b.gebietAbstand.AUR).toBeLessThan(-LOHN_GEBIET.zone);
    expect(b.gebietAbstand.VES).toBeGreaterThan(LOHN_GEBIET.zone);
    expect(b.gebietNot.AUR).toBe(0);
    // Olympiade: beide Ligen Kader 14 bei zwei Klubs (alle in Liga 1), Liga 2 leer zaehlt 0: Abstand 0, Hoehe bleibt 1
    expect(b.hoehe).toBeCloseTo(1, 5);
    expect(aktualisiereLohnKlassen(neu as never)).toBe(neu);
  });

  it("Kassen-Waechter: ueber 20 % der Klubs im Minus senkt das Niveau auch bei vollem Kader", () => {
    const spieler = (id: string, mw: number) => ({ id, marketValue: mw, displayMarketValue: mw, salaryDemand: mw * 0.3, displaySalary: mw * 0.3 }) as never;
    const gs = stempleLohnGebietNeuesSpiel(stempleLohnUntenNeuesSpiel(stempleLohnKlassenNeuesSpiel({ ...(spielstand() as object), players: Array.from({ length: 40 }, (_, i) => spieler(`p${i}`, 10 + i)), teams: [], rosters: [] } as never) as never));
    const ids = SCHATTEN_STAMM.filter((s) => s.kontinent === "VES").map((s) => s.id);
    const teams = ids.map((id, i) => ({ id, k: "VES", liga: SCHATTEN_STAMM.find((s) => s.id === id)!.ligaStufe, kasse: i < ids.length * 0.3 ? -5 : 5, spieler: Array.from({ length: 16 }, (_, j) => ({ p: `${id}-${j}`, g: 3, e: 3 })) }));
    const neu = aktualisiereLohnKlassen({ ...gs, schattenWelt: { teams } } as never) as never as { seasonState: { lohnNiveau: { hoeheGebiet: Record<string, number>; gebietNot: Record<string, number> } } };
    expect(neu.seasonState.lohnNiveau.gebietNot.VES).toBeGreaterThan(0.2);
    expect(neu.seasonState.lohnNiveau.hoeheGebiet.VES).toBeLessThan(1);
  });
});
