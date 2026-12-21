import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { abgabeAufloesungAktivFuer, abgabeAufloesungFuer, abgabeAufloesungSchalter, stempleAbgabeAufloesung, stempleAbgabeAufloesungNeuesSpiel } from "@/lib/resolve/abgabe-aufloesung";
import { abfindungFuer, istMarktAbgabe, marktAbgabeFuer } from "@/lib/market/abgabe-aufloesung";
import { verkaufsAbwaegung } from "@/lib/ai/organic-squad/utility";

const ENV = ["OLY_ABGABE_AUFLOESUNG", "NEXT_PUBLIC_OLY_ABGABE_AUFLOESUNG"] as const;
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

describe("abgabeAufloesung: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(abgabeAufloesungSchalter()).toBe("neu");
    process.env.OLY_ABGABE_AUFLOESUNG = "alt";
    expect(abgabeAufloesungSchalter()).toBe("alt");
    process.env.OLY_ABGABE_AUFLOESUNG = "alt-sofort";
    expect(abgabeAufloesungSchalter()).toBe("alt");
    process.env.OLY_ABGABE_AUFLOESUNG = "irgendwas";
    expect(abgabeAufloesungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAbgabeAufloesungNeuesSpiel(spielstand());
    expect(gs.seasonState.abgabeAufloesung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAbgabeAufloesungNeuesSpiel(gs)).toBe(gs);
    expect(stempleAbgabeAufloesung(gs)).toBe(gs);
    expect(abgabeAufloesungFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_ABGABE_AUFLOESUNG = "alt";
    const gs = stempleAbgabeAufloesungNeuesSpiel(spielstand());
    expect(abgabeAufloesungFuer(gs)).toBe("alt");
    delete process.env.OLY_ABGABE_AUFLOESUNG;
    const spaeter = stempleAbgabeAufloesung(spielstand([], 2, { abgabeAufloesung: gs.seasonState.abgabeAufloesung }));
    expect(abgabeAufloesungFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.abgabeAufloesung?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(abgabeAufloesungFuer(gs)).toBe("alt");
      const gestempelt = stempleAbgabeAufloesung(gs);
      expect(abgabeAufloesungFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(abgabeAufloesungFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.abgabeAufloesung?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAbgabeAufloesungNeuesSpiel(spielstand());
    const s2 = stempleAbgabeAufloesung(spielstand([], 2, { abgabeAufloesung: s1.seasonState.abgabeAufloesung }));
    expect(s2.seasonState.abgabeAufloesung).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(abgabeAufloesungFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAbgabeAufloesungNeuesSpiel(spielstand());
    process.env.OLY_ABGABE_AUFLOESUNG = "alt";
    const zurueck = stempleAbgabeAufloesung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(abgabeAufloesungFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(abgabeAufloesungFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.abgabeAufloesung?.ursprung).toBe("neu");
    delete process.env.OLY_ABGABE_AUFLOESUNG;
    const wieder = stempleAbgabeAufloesung({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(abgabeAufloesungFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(abgabeAufloesungFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAbgabeAufloesung(leer)).toBe(leer);
    expect(stempleAbgabeAufloesungNeuesSpiel(leer)).toBe(leer);
  });
});

function mitRegel(rest: Record<string, unknown> = {}) {
  return stempleAbgabeAufloesungNeuesSpiel({ ...(spielstand() as object), ...rest } as never) as never;
}

describe("abgabeAufloesung: Abfindung und Regel je Abgabe", () => {
  beforeEach(() => {
    for (const n of ENV) delete process.env[n];
  });
  afterEach(() => {
    for (const n of ENV) delete process.env[n];
  });

  const eintrag = (rest: Record<string, unknown>) => ({ teamId: "T1", contractLength: 3, salary: 10, contractShape: "balanced", ...rest }) as never;

  it("Abfindung ist die Haelfte des Restgehalts, mindestens ein halbes Jahresgehalt als Rest", () => {
    const gs = mitRegel();
    // drei offene Jahre zu je 10 C (Jahresplan), im Spielstand ohne bezahltes Jahr: Rest 30, Abfindung 15
    const drei = eintrag({ yearlySalarySchedule: [{ salary: 10 }, { salary: 10 }, { salary: 10 }] });
    expect(abfindungFuer(gs, drei)).toBe(15);
    // nur ein Jahr: 5
    expect(abfindungFuer(gs, eintrag({ contractLength: 1, yearlySalarySchedule: [{ salary: 10 }] }))).toBe(5);
    // nichts mehr offen: Rest zaehlt mindestens ein halbes Jahr, also 0,25 x Gehalt
    expect(abfindungFuer(gs, eintrag({ contractLength: 0, yearlySalarySchedule: [] }))).toBe(2.5);
  });

  it("Regel je Abgabe: nur mit Stempel neu, ein Verkauf mit zugesagtem Preis ist keine Marktabgabe", () => {
    const e = eintrag({ yearlySalarySchedule: [{ salary: 10 }, { salary: 10 }] });
    expect(marktAbgabeFuer(mitRegel(), e)).toEqual({ abfindung: 10 });
    expect(marktAbgabeFuer(spielstand(), e)).toBeNull();
    expect(marktAbgabeFuer(null, e)).toBeNull();
    expect(istMarktAbgabe({})).toBe(true);
    expect(istMarktAbgabe({ vermittlerPreis: 12 })).toBe(false);
    expect(istMarktAbgabe({ vermittlerPreis: 0 })).toBe(false);
  });

  it("Rueckweg und Notbremse", () => {
    const e = eintrag({ yearlySalarySchedule: [{ salary: 10 }] });
    const gs = mitRegel();
    expect(abgabeAufloesungAktivFuer(gs)).toBe(true);
    process.env.OLY_ABGABE_AUFLOESUNG = "alt-sofort";
    expect(abgabeAufloesungAktivFuer(gs)).toBe(false);
    expect(marktAbgabeFuer(gs, e)).toBeNull();
  });
});

describe("abgabeAufloesung: Abwaegung der KI (Erloes 0, Restgehalt = Abfindung)", () => {
  const basis = { marktwert: 20, gehalt: 6, leistungsFaktor: 1, staerkeVerhaeltnis: 1, kaderVorher: 14, spieltagsBedarf: 6, finanznot: false, wWin: 0.5, wProfit: 0.1, zufall: 0.5 };

  it("alt: Verkauf zum Marktwert lohnt; neu: dieselbe Abgabe kostet die Abfindung und lohnt nur, wenn der Vertrag mehr kostet als er bringt", () => {
    const alt = verkaufsAbwaegung({ ...basis, preis: 19.8, restgehalt: 0, vertragswert: -4 });
    const neuBrauchbar = verkaufsAbwaegung({ ...basis, preis: 0, restgehalt: 9, vertragswert: 5 });
    const neuSchlecht = verkaufsAbwaegung({ ...basis, preis: 0, restgehalt: 9, vertragswert: -20 });
    expect(alt.erloes).toBeCloseTo(19.8, 6);
    expect(neuBrauchbar.erloes).toBe(-9);
    expect(neuBrauchbar.vorteil).toBeLessThan(0); // brauchbarer Spieler: nie abgeben
    expect(neuBrauchbar.vorteil).toBeLessThan(alt.vorteil);
    expect(neuSchlecht.vorteil).toBeGreaterThan(neuBrauchbar.vorteil); // ein schwer tragbarer Vertrag ist die Abfindung eher wert
  });
});
