/**
 * KI ALS KAEUFER (S6, 21.12., Stempel `kiKaeufer`, Doku `docs/regeln/ki-kaeufer.md`): Angebote aus den Geboten der KI-Klubs, Eroeffnung unter dem Richtpreis, Hin und Her mit der Verkaeufer-KI
 * (Gegenforderung, Nachbessern in zwei Runden, Annehmen), Scheitern, Zahlweise nach der Vorliebe des Verkaeufers, Weiterverkaufsanteil als Bruecke, Ausstiegsklausel, Rueckweg. Zahlen sind
 * Vorschlaege; geprueft wird das VERHALTEN. Mit `KI_KAEUFER_BELEG=1` druckt der Test den Verlauf je Beispiel (Beleg fuer die PR).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({
  richtpreis: 10,
  prognose: 30,
  vorstandFrei: Infinity,
}));

vi.mock("@/lib/finance/vorstand-budgetfreigabe", () => ({
  kaufRahmen: () => ({ gedeckelt: Number.isFinite(dienst.vorstandFrei), pflichtKader: 0, abloeseFrei: dienst.vorstandFrei, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: dienst.vorstandFrei, salary: Infinity }) }),
}));
vi.mock("@/lib/market/angebot-preis", () => ({
  verkaeuferPreis: () => ({ ok: true, richtpreis: dienst.richtpreis, marktwert: 10, richtpreisNormal: dienst.richtpreis, sicht: null }),
}));
vi.mock("@/lib/marktwert/marktwert-prognose", () => ({
  marktwertPrognoseFuer: () => dienst.prognose,
}));

import { angeboteDerSaison } from "@/lib/market/angebot-lesen";
import { kiKaeuferAntwortet, legeAngebotAn, verwalteAngebote } from "@/lib/market/angebot-vorgang";
import { KI_KAEUFER, abRaster, kiEroeffnung, kiKaeuferEntscheidung, kiZahlweise, sofortWert, verkaeuferSicht } from "@/lib/market/ki-kaeufer";
import { legeKiAngeboteAn } from "@/lib/market/ki-angebote";
import { legeKiAngebote } from "@/lib/market/ki-kaeufer-ablauf";
import { ausstiegBisSaisonNr, ausstiegGilt } from "@/lib/market/spieler-klauseln";
import { verhandlungsZaehlerFuer } from "@/lib/market/verhandlung-zaehler";
import type { AngebotVorgangRecord, GameState, KiGebot } from "@/lib/data/olyDataTypes";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format: "neu" | "alt" = "neu", ursprung = true) => ({ seasonId: "season-2", wechsel: [{ ab: null, format }], ...(ursprung ? { ursprung: "neu" } : {}) });

type Opt = {
  ki?: "neu" | "alt";
  /** Direkter Handel zwischen Teams (V3, `kiAngebote`): ohne ihn bietet kein KI-Klub. */
  direkt?: "neu" | "alt";
  klauseln?: "neu" | "alt";
  raten?: boolean;
  rueckkauf?: boolean;
  gebote?: Array<Partial<KiGebot>>;
  cash?: Record<string, number>;
  mensch?: string[];
  rosters?: unknown[];
  angebote?: unknown[];
};

function gebot(extra: Partial<KiGebot> = {}): KiGebot {
  return { teamId: "K1", playerId: "p1", besitzerTeamId: "V1", betrag: 11, richtpreis: 10, marktwert: 10, zahlungsbereitschaft: 12, wissensgrad: 1, zweitesGebot: null, mitbieter: 0, stufe: 1, disziplinId: null, stand: MD[3], ...extra };
}

function spielstand(opt: Opt = {}): GameState {
  const mensch = new Set(opt.mensch ?? ["M1"]);
  const cash = { M1: 100, K1: 100, K2: 100, V1: 80, V2: 80, ...(opt.cash ?? {}) } as Record<string, number>;
  const team = (teamId: string) => ({ teamId, name: `Team ${teamId}`, cash: cash[teamId], humanControlled: mensch.has(teamId) });
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: 4, matchdayIds: MD },
    matchdayState: { matchdayId: MD[3], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: 3 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      verhandlungRegel: stempel("neu", false),
      transferMitte: stempel("neu", false),
      transferWechsel: stempel("neu", false),
      transferImmer: stempel("neu", false),
      angebotVorgang: stempel("neu", false),
      verhandlungGeduld: stempel(),
      verhandlungSpielraum: stempel(),
      verhandlungKlauseln: stempel(opt.klauseln ?? "neu"),
      kiKaeufer: stempel(opt.ki ?? "neu"),
      kiAngebote: stempel(opt.direkt ?? "neu"),
      ...(opt.raten === false ? {} : { abloeseRaten: stempel() }),
      ...(opt.rueckkauf ? { klauselRueckkauf: stempel() } : {}),
      kaufVormerkungen: [],
      kiGebote: { seasonId: "season-2", matchdayId: MD[3], gebote: (opt.gebote ?? [gebot()]).map((g) => gebot(g)), verloren: 0 },
      angebote: opt.angebote ?? [],
    },
    rosters: opt.rosters ?? [
      { id: "r-p1", playerId: "p1", teamId: "V1", contractLength: 3 },
      { id: "r-p2", playerId: "p2", teamId: "V1", contractLength: 3 },
      { id: "r-p3", playerId: "p3", teamId: "V2", contractLength: 3 },
      { id: "r-p4", playerId: "p4", teamId: "V2", contractLength: 3 },
      { id: "r-p5", playerId: "p5", teamId: "K1", contractLength: 3 },
      { id: "r-p6", playerId: "p6", teamId: "K2", contractLength: 3 },
      { id: "r-p7", playerId: "p7", teamId: "M1", contractLength: 3 },
    ],
    teams: ["M1", "K1", "K2", "V1", "V2"].map(team),
    players: ["p1", "p2", "p3", "p4", "p5", "p6", "p7"].map((id) => ({ id, name: `Spieler ${id}`, marketValue: 10, rating: 10 })),
    transferHistory: [],
    teamIdentities: [],
    logs: [],
  } as never;
}

const liste = (gs: GameState) => angeboteDerSaison(gs);

/** Der Verlauf eines KI-Angebots als Zeilen (Beleg): was jede Seite getan hat, bis zum Ende. */
function verlauf(gs0: GameState, id: string): { gs: GameState; zeilen: string[] } {
  const gs = verwalteAngebote(gs0, { abschluss: false });
  const a = liste(gs).find((e) => e.id === id)!;
  const f = (zahl: number | null | undefined) => (zahl == null ? "-" : `${zahl.toFixed(2)} C`);
  const zeilen = (a.kiVerlauf ?? []).map((z) => `${z.von === "kaeufer" ? `Käufer ${a.kaeuferTeamId}` : `Verkäufer ${a.verkaeuferTeamId}`}: ${z.art}${z.betrag != null ? ` ${f(z.betrag)}` : ""}`);
  zeilen.push(`Ende: ${a.status}${a.grund ? ` (${a.grund})` : ""}, Preis ${f(a.betrag)}${a.raten ? ` (${f(a.sofort)} sofort + ${a.raten} Raten)` : ""}${a.klauseln?.weiterverkaufProzent ? `, ${a.klauseln.weiterverkaufProzent} % Weiterverkauf` : ""}, Zahlungsbereitschaft ${f(a.kiZahlung)}`);
  return { gs, zeilen };
}

afterEach(() => {
  dienst.richtpreis = 10;
  dienst.prognose = 30;
  dienst.vorstandFrei = Infinity;
});

describe("Eroeffnung und Zahlweise", () => {
  it("er eroeffnet unter dem Richtpreis, naeher dran, je eifriger er ist, und nie ueber seiner Zahlungsbereitschaft", () => {
    const lau = kiEroeffnung({ betrag: 10.2, richtpreis: 10, zahlungsbereitschaft: 14 });
    const eifrig = kiEroeffnung({ betrag: 13.5, richtpreis: 10, zahlungsbereitschaft: 14 });
    expect(lau).toBeLessThan(10);
    expect(eifrig).toBeLessThan(10);
    expect(eifrig).toBeGreaterThan(lau);
    expect(lau).toBeGreaterThanOrEqual(KI_KAEUFER.eroeffnungMin * 10 - 0.5);
    expect(abRaster(9.76)).toBe(9.5);
  });

  it("reicht die Kasse und will der Verkaeufer Geld jetzt, zahlt er alles sofort", () => {
    const gs = spielstand();
    const z = kiZahlweise(gs, { wert: 10, zb: 12, kasseFrei: 50, jahresRahmen: 50, sicht: { lage: "knapp", vorliebe: "cash", satz: 0.3 } });
    expect(z).toEqual({ betrag: 10, sofort: 10, raten: 0 });
  });

  it("fehlt ihm das Sofortgeld, zahlt er in Raten, und der Wert bleibt in seiner Zahlungsbereitschaft", () => {
    const gs = spielstand();
    const z = kiZahlweise(gs, { wert: 10, zb: 10.5, kasseFrei: 6, jahresRahmen: 6, sicht: { lage: "normal", vorliebe: "neutral", satz: 0.15 } })!;
    expect(z.raten).toBeGreaterThan(0);
    expect(z.sofort).toBeLessThan(6);
    expect(sofortWert(z)).toBeLessThanOrEqual(10.5 + 1e-6);
  });

  it("bevorzugt der Verkaeufer Raten und ist die Kasse knapp (unter dem 1,5-fachen), behaelt er Kasse und zahlt in Raten; bei Geldnot des Verkaeufers nie", () => {
    const gs = spielstand();
    const raten = kiZahlweise(gs, { wert: 10, zb: 12, kasseFrei: 12, jahresRahmen: 12, sicht: { lage: "komfortabel", vorliebe: "raten", satz: 0.04 } })!;
    expect(raten.raten).toBeGreaterThan(0);
    const reich = kiZahlweise(gs, { wert: 10, zb: 12, kasseFrei: 40, jahresRahmen: 40, sicht: { lage: "komfortabel", vorliebe: "raten", satz: 0.04 } })!;
    expect(reich.raten).toBe(0);
    const geldnot = kiZahlweise(gs, { wert: 10, zb: 12, kasseFrei: 6, jahresRahmen: 6, sicht: { lage: "geldnot", vorliebe: "cash", satz: 0.3 } });
    expect(geldnot).toBeNull();
  });

  it("ohne die Raten-Regel zahlt er nur sofort oder gar nicht", () => {
    const gs = spielstand({ raten: false });
    expect(kiZahlweise(gs, { wert: 10, zb: 12, kasseFrei: 6, jahresRahmen: 6, sicht: { lage: "normal", vorliebe: "neutral", satz: 0.15 } })).toBeNull();
  });

  it("die Sicht auf den Verkaeufer nennt Lage, Vorliebe und Satz (die Vorliebe ist auch fuer Menschen als Wort sichtbar)", () => {
    const s = verkaeuferSicht(spielstand(), "V1");
    expect(["geldnot", "knapp", "normal", "komfortabel"]).toContain(s.lage);
    expect(["cash", "raten", "neutral"]).toContain(s.vorliebe);
    expect(s.satz).toBeGreaterThan(0);
  });
});

describe("Angebote aus den Geboten anlegen", () => {
  it("legt aus dem Gebot ein Angebot der KI an: unter dem Richtpreis, mit Zahlungsbereitschaft, hoechstens eines je Klub", () => {
    const gs = spielstand({ gebote: [{ playerId: "p1" }, { playerId: "p2" }] });
    const neu = legeKiAngebote(gs);
    const l = liste(neu);
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ anbieterart: "ki", kaeuferTeamId: "K1", verkaeuferTeamId: "V1", playerId: "p1", status: "offen", kiZahlung: 12 });
    expect(l[0]!.betrag).toBeLessThan(10);
    expect(l[0]!.betrag).toBeGreaterThanOrEqual(9);
    expect(verhandlungsZaehlerFuer(neu).angebote).toBe(1);
    // Im naechsten Abschluss folgt das zweite, das erste nie noch einmal.
    const spaeter = liste(legeKiAngebote(neu));
    expect(spaeter.map((a) => a.playerId).sort()).toEqual(["p1", "p2"]);
    expect(liste(legeKiAngebote(legeKiAngebote(neu))).length).toBe(2);
  });

  it("zwei KI-Klubs legen je eines an; ein menschlicher Verkaeufer bekommt hoechstens zwei neue je Abschluss", () => {
    const gs = spielstand({
      mensch: ["M1", "V1"],
      gebote: [
        { teamId: "K1", playerId: "p1" },
        { teamId: "K2", playerId: "p2" },
        { teamId: "K3" as never, playerId: "p1" },
      ],
    });
    const l = liste(legeKiAngebote(gs));
    expect(l.filter((a) => a.verkaeuferTeamId === "V1")).toHaveLength(2);
    const eins = spielstand({ mensch: ["M1", "V1"], gebote: [{ teamId: "K1", playerId: "p1" }, { teamId: "K2", playerId: "p2" }] });
    expect(liste(legeKiAngebote(eins))).toHaveLength(2);
  });

  it("ein Menschen-Team als Kaeufer bekommt nie ein KI-Angebot", () => {
    const gs = spielstand({ gebote: [{ teamId: "M1", playerId: "p1" }] });
    expect(legeKiAngebote(gs)).toBe(gs);
  });

  it("kein Angebot, wenn die Kasse fehlt und die Raten-Regel aus ist", () => {
    const gs = spielstand({ raten: false, cash: { K1: 2 }, gebote: [{ zahlungsbereitschaft: 12 }] });
    expect(liste(legeKiAngebote(gs))).toHaveLength(0);
  });

  it("hat der Spieler eine gueltige Ausstiegsklausel in seiner Zahlungsbereitschaft, holt ihn der Klub zur Klausel: sofort angenommen", () => {
    const rosters = (spielstand().rosters as Array<Record<string, unknown>>).map((r) => (r.playerId === "p1" ? { ...r, ausstiegsKlausel: { betrag: 11.5, bisSaisonNr: 4, seasonId: "season-1" } } : r));
    const gs = spielstand({ rosters, gebote: [{ zahlungsbereitschaft: 12.5 }] });
    const a = liste(legeKiAngebote(gs))[0]!;
    expect(a).toMatchObject({ betrag: 11.5, status: "angenommen", ausstieg: true });
    expect(a.raten).toBeFalsy();
    // Liegt die Klausel ueber seiner Zahlungsbereitschaft, eroeffnet er normal.
    const teuer = liste(legeKiAngebote(spielstand({ rosters, gebote: [{ zahlungsbereitschaft: 11 }] })))[0]!;
    expect(teuer.status).toBe("offen");
  });

  it("Rueckweg: mit `kiKaeufer` alt legt die KI nichts an, dieselbe Referenz", () => {
    const gs = spielstand({ ki: "alt" });
    expect(legeKiAngebote(gs)).toBe(gs);
  });
});

describe("Hin und Her mit der Verkaeufer-KI", () => {
  const verhandle = (opt: Opt) => {
    const start = legeKiAngebote(spielstand(opt));
    const id = liste(start)[0]!.id;
    return verlauf(start, id);
  };

  it("EINIGUNG: Richtpreis 10, Zahlungsbereitschaft 12: es kommt zur Einigung im Rahmen von Spielraum und Zahlungsbereitschaft", () => {
    const { gs, zeilen } = verhandle({});
    const a = liste(gs)[0]!;
    if (process.env.KI_KAEUFER_BELEG) process.stdout.write(`BELEG Einigung\n${zeilen.join("\n")}\n`);
    expect(a.status).toBe("angenommen");
    expect(a.betrag).toBeLessThanOrEqual(12 + 1e-6);
    expect(a.betrag).toBeGreaterThanOrEqual(10 * (1 - 0.1) - 0.5);
    expect(verhandlungsZaehlerFuer(gs).angenommen).toBeGreaterThan(0);
  });

  it("SCHEITERN: verlangt der Verkaeufer mehr, als der Klub zahlen will, geht der Klub (Absage zaehlt, Grund steht am Vorgang)", () => {
    dienst.richtpreis = 12.4;
    const { gs, zeilen } = verhandle({ klauseln: "alt" });
    const a = liste(gs)[0]!;
    if (process.env.KI_KAEUFER_BELEG) process.stdout.write(`BELEG Scheitern\n${zeilen.join("\n")}\n`);
    expect(a.status).toBe("abgelehnt");
    expect(["ki_zu_teuer", "ki_keine_kasse", "verhandlung_geplatzt", "letztes_abgelehnt"]).toContain(a.grund);
    const z = verhandlungsZaehlerFuer(gs);
    expect(z.abgelehnt + z.gescheitert).toBeGreaterThan(0);
    expect(a.reserviert).toBe(0);
  });

  it("NACHBESSERN (KI_KLUB_WISSEN): hatte er zu niedrig geschaetzt, nennt der Verkaeufer seine Forderung statt abzubrechen, und er legt bis zu seiner Lerngrenze nach", () => {
    dienst.richtpreis = 20;
    const ohne = liste(verhandle({ klauseln: "alt", raten: false }).gs)[0]!;
    expect(ohne.grund).toBe("verhandlung_geplatzt");
    const mit = liste(verhandle({ klauseln: "alt", raten: false, gebote: [{ lernGrenze: 24 }] }).gs)[0]!;
    expect(mit.status).toBe("angenommen");
    expect(mit.betrag).toBeGreaterThan(12);
    expect(mit.betrag).toBeLessThanOrEqual(24);
    // Passt die Forderung nicht in seine Spanne, bleibt es beim Abbruch.
    expect(liste(verhandle({ klauseln: "alt", raten: false, gebote: [{ lernGrenze: 15 }] }).gs)[0]!.grund).toBe("verhandlung_geplatzt");
  });

  it("jede Runde hat ein Ende: nie mehr als drei Gebote (Eroeffnung plus zwei Nachbesserungen)", () => {
    for (const richt of [9, 10, 11, 11.8, 12, 12.4, 13]) {
      dienst.richtpreis = richt;
      const { gs } = verhandle({});
      const a = liste(gs)[0]!;
      expect(["angenommen", "abgelehnt", "gegenforderung", "offen"]).toContain(a.status);
      expect(a.runde ?? 1).toBeLessThanOrEqual(1 + KI_KAEUFER.nachbessernRunden);
    }
  });

  it("er zahlt nie ueber seiner Zahlungsbereitschaft, auch nicht mit Raten", () => {
    for (const richt of [10, 11, 11.8, 12]) {
      dienst.richtpreis = richt;
      const { gs } = verhandle({ cash: { K1: 6 } });
      const a = liste(gs)[0];
      if (!a || a.status !== "angenommen") continue;
      expect(sofortWert(a)).toBeLessThanOrEqual(12 + 0.05);
    }
  });
});

describe("Entscheidung auf eine Gegenforderung", () => {
  const basis = (extra: Partial<AngebotVorgangRecord>): AngebotVorgangRecord =>
    ({
      id: "a1", seasonId: "season-2", anbieterart: "ki", kaeuferTeamId: "K1", verkaeuferTeamId: "V1", playerId: "p1", activePlayerId: "r-p1", betrag: 9.5, gestelltAm: MD[3],
      status: "gegenforderung", reserviert: 9.5, kiZahlung: 12, runde: 1, gegenBetrag: 10.5, gegenSofort: 10.5, gegenRaten: 0, ...extra,
    }) as AngebotVorgangRecord;
  const kontext = { kasseFrei: 80, jahresRahmen: 80, klauselnErlaubt: false };

  it("liegt die Forderung in der Zahlungsbereitschaft, kommt er auf halber Strecke entgegen, im letzten Angebot nimmt er an", () => {
    const gs = spielstand();
    const e = kiKaeuferEntscheidung(gs, basis({}), kontext)!;
    expect(e.art).toBe("nachbessern");
    if (e.art === "nachbessern") expect(e.betrag).toBeCloseTo(10, 0);
    expect(kiKaeuferEntscheidung(gs, basis({ letztes: true }), kontext)).toEqual({ art: "annehmen" });
    expect(kiKaeuferEntscheidung(gs, basis({ runde: 3 }), kontext)).toEqual({ art: "annehmen" });
    expect(kiKaeuferEntscheidung(gs, basis({ gegenBetrag: 9.52, gegenSofort: 9.52 }), kontext)).toEqual({ art: "annehmen" });
  });

  it("liegt sie darueber, nennt er einmal sein Maximum, danach geht er", () => {
    const gs = spielstand();
    const e = kiKaeuferEntscheidung(gs, basis({ gegenBetrag: 13, gegenSofort: 13 }), kontext)!;
    expect(e).toMatchObject({ art: "nachbessern" });
    if (e.art === "nachbessern") expect(e.betrag).toBeLessThanOrEqual(12);
    expect(kiKaeuferEntscheidung(gs, basis({ gegenBetrag: 13, gegenSofort: 13, betrag: 12, runde: 2 }), kontext)).toEqual({ art: "ablehnen", grund: "zu_teuer" });
    expect(kiKaeuferEntscheidung(gs, basis({ gegenBetrag: 13, gegenSofort: 13, letztes: true }), kontext)).toEqual({ art: "ablehnen", grund: "zu_teuer" });
  });

  it("ein Talent mit kleiner Luecke: statt mehr Bargeld bietet er sein Maximum plus einen Weiterverkaufsanteil (hoechstens 20 %)", () => {
    const gs = spielstand();
    const e = kiKaeuferEntscheidung(gs, basis({ gegenBetrag: 13, gegenSofort: 13 }), { ...kontext, klauselnErlaubt: true })!;
    expect(e.art).toBe("nachbessern");
    if (e.art !== "nachbessern") return;
    expect(e.klauseln?.weiterverkaufProzent).toBeGreaterThan(0);
    expect(e.klauseln!.weiterverkaufProzent!).toBeLessThanOrEqual(KI_KAEUFER.klauselProzentMax);
    expect(e.betrag).toBeLessThanOrEqual(12);
    // Ein Veteran (Prognose unter dem Preis) bringt dem Verkaeufer nichts: keine Klausel, nur das Maximum.
    dienst.prognose = 5;
    const alt = kiKaeuferEntscheidung(gs, basis({ gegenBetrag: 13, gegenSofort: 13 }), { ...kontext, klauselnErlaubt: true })!;
    expect(alt.art === "nachbessern" && alt.klauseln).toBeFalsy();
  });

  it("ohne Zahlungsbereitschaft (kein Angebot der KI-Planung) antwortet er nicht", () => {
    expect(kiKaeuferEntscheidung(spielstand(), basis({ kiZahlung: null }), kontext)).toBeNull();
  });
});

describe("Antwort im Vorgang", () => {
  it("auf die Gegenforderung eines menschlichen Verkaeufers antwortet die KI im naechsten Durchgang (nachbessern: Vorgang geht mit hoeherem Gebot zurueck ins Postfach, Frist neu)", () => {
    const rosters = (spielstand().rosters as Array<Record<string, unknown>>).map((r) => r);
    const a = {
      id: "a1", seasonId: "season-2", anbieterart: "ki", kaeuferTeamId: "K1", verkaeuferTeamId: "M1", playerId: "p7", activePlayerId: "r-p7", betrag: 9.5, gestelltAm: MD[2],
      status: "gegenforderung", reserviert: 9.5, kiZahlung: 12, runde: 1, gegenBetrag: 11.5, gegenSofort: 11.5, gegenRaten: 0, fristAbschluesse: 1,
    };
    const gs = spielstand({ rosters, angebote: [a] });
    const nach = verwalteAngebote(gs, { abschluss: true });
    const n = liste(nach)[0]!;
    expect(n.status).toBe("offen");
    expect(n.betrag).toBeGreaterThan(9.5);
    expect(n.betrag).toBeLessThanOrEqual(12);
    expect(n.runde).toBe(2);
    expect(n.fristAbschluesse).toBeGreaterThan(0);
  });

  it("ohne beide Regeln (Rueckweg) verfaellt die Gegenforderung an die KI wie vorher", () => {
    const a = {
      id: "a1", seasonId: "season-2", anbieterart: "ki", kaeuferTeamId: "K1", verkaeuferTeamId: "V1", playerId: "p1", activePlayerId: "r-p1", betrag: 9.5, gestelltAm: MD[2],
      status: "gegenforderung", reserviert: 9.5, kiZahlung: 12, runde: 1, gegenBetrag: 10.5, gegenSofort: 10.5, gegenRaten: 0, fristAbschluesse: 2,
    };
    const nach = verwalteAngebote(spielstand({ ki: "alt", direkt: "alt", angebote: [a] }), { abschluss: true });
    expect(liste(nach)[0]).toMatchObject({ status: "verfallen", grund: "keine_antwort" });
    // Nur `kiKaeufer` alt: der einfache V3-Weg antwortet (Gegenforderung in der Zahlungsbereitschaft = Ja).
    const v3 = verwalteAngebote(spielstand({ ki: "alt", angebote: [a] }), { abschluss: true });
    expect(liste(v3)[0]).toMatchObject({ status: "angenommen" });
  });

  it("kiKaeuferAntwortet ist ohne Regel oder ohne Zahlungsbereitschaft ein No-Op (null)", () => {
    const a = { id: "a1", seasonId: "season-2", anbieterart: "mensch", kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1", activePlayerId: "r-p1", betrag: 9.5, gestelltAm: MD[2], status: "gegenforderung", reserviert: 9.5, gegenBetrag: 10.5, runde: 1 };
    expect(kiKaeuferAntwortet(spielstand({ angebote: [a] }), "a1")).toBeNull();
    expect(kiKaeuferAntwortet(spielstand({ ki: "alt", angebote: [{ ...a, kiZahlung: 12 }] }), "a1")).toBeNull();
  });

  it("legeAngebotAn vermerkt die Zahlungsbereitschaft nur bei der KI", () => {
    const r = legeAngebotAn(spielstand(), { kaeuferTeamId: "M1", playerId: "p1", betrag: 10 });
    expect(r.ok && r.angebot.kiZahlung).toBeFalsy();
  });
});

describe("Ausstiegsklausel gilt ueber die ganze Vertragslaufzeit (Chris 21.12.)", () => {
  it("bis zum Ende des Vertrags (1 bis 5 Saisons), im Fenster zum Saisonwechsel ab der naechsten Saison", () => {
    const gs = spielstand();
    expect(ausstiegBisSaisonNr(gs, 5, 4)).toBe(2 + 5 - 1);
    expect(ausstiegBisSaisonNr(gs, 1, 4)).toBe(2);
    expect(ausstiegBisSaisonNr(gs, 9, 4)).toBe(2 + 5 - 1);
    expect(ausstiegBisSaisonNr(gs, null, 4)).toBe(4);
    const wechsel = { ...(gs as object), gamePhase: "season_end_management", seasonState: { ...(gs as GameState).seasonState, transferWechsel: stempel("neu", false) } } as never;
    expect(ausstiegBisSaisonNr(wechsel, 3, 4)).toBeGreaterThanOrEqual(2 + 3 - 1);
    const spaet = { ...(gs as object), season: { id: "season-4" } } as never;
    expect(ausstiegGilt(spaet, { ausstiegsKlausel: { betrag: 5, bisSaisonNr: 6, seasonId: "season-2" } })).toBe(true);
    expect(ausstiegGilt({ ...(gs as object), season: { id: "season-7" } } as never, { ausstiegsKlausel: { betrag: 5, bisSaisonNr: 6, seasonId: "season-2" } })).toBe(false);
  });
});

describe("Zwei Wege, nie doppelt: KI-Angebote (V3, `kiAngebote`) und KI als Kaeufer (S6, `kiKaeufer`)", () => {
  it("beide an: nur der Kaeufer mit Hin und Her legt an, der V3-Weg tut nichts", () => {
    const gs = spielstand();
    expect(legeKiAngeboteAn(gs).bericht.angelegt).toBe(0);
    expect(liste(legeKiAngebote(gs))).toHaveLength(1);
    expect(liste(legeKiAngebote(gs))[0]!.kiZahlung).toBe(12);
  });

  it("`kiKaeufer` alt (Rueckweg): der einfache V3-Weg bietet den Betrag des Gebots", () => {
    const gs = spielstand({ ki: "alt" });
    expect(liste(legeKiAngebote(gs))).toHaveLength(0);
    const v3 = legeKiAngeboteAn(gs);
    expect(v3.bericht.angelegt).toBe(1);
    expect(liste(v3.gameState)[0]).toMatchObject({ betrag: 11, anbieterart: "ki" });
  });

  it("`kiAngebote` alt (Rueckweg): kein KI-Klub bietet, auf keinem der beiden Wege", () => {
    const gs = spielstand({ direkt: "alt" });
    expect(liste(legeKiAngebote(gs))).toHaveLength(0);
    expect(legeKiAngeboteAn(gs).bericht.angelegt).toBe(0);
  });
});

describe("Knapper Kaeufer (klauselRueckkauf): ein Teil als Einsatz-Bonus", () => {
  const erstes = (opt: Opt) => angeboteDerSaison(legeKiAngebote(spielstand(opt)))[0]!;

  it("knappe Kasse: rund 10 % kommen erst nach 10 Einsaetzen, Bargeld plus Bonus = das Gebot ohne die Regel", () => {
    const ohne = erstes({ cash: { K1: 13 } });
    const mit = erstes({ cash: { K1: 13 }, rueckkauf: true });
    const bonus = mit.klauseln?.einsatzBonus;
    expect(bonus?.einsaetze).toBe(10);
    expect(bonus!.betrag).toBeGreaterThan(0);
    expect(mit.betrag).toBeLessThan(ohne.betrag);
    expect(mit.betrag + bonus!.betrag).toBeCloseTo(ohne.betrag, 2);
  });

  it("volle Kasse oder Regel aus: alles bar", () => {
    expect(erstes({ cash: { K1: 100 }, rueckkauf: true }).klauseln?.einsatzBonus).toBeUndefined();
    expect(erstes({ cash: { K1: 13 } }).klauseln?.einsatzBonus).toBeUndefined();
  });
});
