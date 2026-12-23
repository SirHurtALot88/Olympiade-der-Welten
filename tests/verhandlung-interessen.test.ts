/**
 * VERHANDLUNG: INTERESSEN DER GEGENSEITE (Stempel `verhandlungInteressen`, Doku `docs/regeln/verhandlung-interessen.md`): echte Mitbieter, Rivale, Wechselwunsch,
 * Verweise des Verkaeufers, Spielraum, Stempel mit Rueckweg und Handgeld nur bei ablösefreien Wechseln.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const welt = vi.hoisted(() => ({
  preis: { ok: true, richtpreis: 70, marktwert: 70, richtpreisNormal: 70, sicht: null } as Record<string, unknown>,
  aufrufe: [] as unknown[][],
  beziehung: new Map<string, number>(),
  intent: null as string | null,
  alter: null as number | null,
  staerke: 0.5,
}));

vi.mock("@/lib/finance/vorstand-budgetfreigabe", () => ({
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));
vi.mock("@/lib/market/angebot-preis", () => ({
  verkaeuferPreis: (...args: unknown[]) => {
    welt.aufrufe.push(args);
    return welt.preis;
  },
}));
vi.mock("@/lib/rivalries/team-rivalries", () => ({
  getTeamRelationship: (von: string, nach: string) => (welt.beziehung.has(`${von}->${nach}`) ? { value: welt.beziehung.get(`${von}->${nach}`)! } : null),
}));
vi.mock("@/lib/morale/player-morale-service", () => ({
  assessPlayerMorale: () => (welt.intent ? { contractIntent: welt.intent } : null),
}));
vi.mock("@/lib/alter/lebenslauf", () => ({ alterVonSpieler: () => welt.alter }));
vi.mock("@/lib/contracts/gehalts-lage-spielstand", () => ({ teamStaerkePerzentil: () => welt.staerke }));

import { pronomen } from "@/lib/text/pronomen";
import { INTERESSEN, alleInteressenSaetze, interessenFuer, mitbieterFuer, mitbieterSatz, wechselSaetze } from "@/lib/market/angebot-interessen";
import { abloeseKern } from "@/lib/market/abloese-modell";
import { legeAngebotAn, verhandlungsWunschFuer, verwalteAngebote } from "@/lib/market/angebot-vorgang";
import { MITBIETER_VERWEIS, RIVALE_VERWEIS, alleVerkaeuferSaetze, verkaeuferSpruch } from "@/lib/market/angebot-verhandlung-text";
import { spielraumFuer, verhandlungsKontext } from "@/lib/market/angebot-verhandlung";
import { verhandlungInteressenAktivFuer } from "@/lib/resolve/verhandlung-interessen";
import { handgeldFuerKauf } from "@/lib/contracts/handgeld-spielstand";
import { stempleHandgeldNurFreiNeuesSpiel } from "@/lib/resolve/handgeld-nur-frei";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format: "neu" | "alt" = "neu", extra: Record<string, unknown> = {}) => ({ seasonId: "season-2", wechsel: [{ ab: null, format }], ...extra });

function spielstand(opt: { interessen?: "neu" | "alt" | null; kiGebote?: unknown; angebote?: unknown[] } = {}) {
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: 4, matchdayIds: MD },
    matchdayState: { matchdayId: MD[3], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: 3 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      verhandlungRegel: stempel(),
      transferMitte: stempel(),
      transferWechsel: stempel(),
      transferImmer: stempel(),
      angebotVorgang: stempel(),
      verhandlungGeduld: stempel("neu", { ursprung: "neu" }),
      verhandlungSpielraum: stempel("neu", { ursprung: "neu" }),
      ...(opt.interessen === null ? {} : { verhandlungInteressen: stempel(opt.interessen ?? "neu", { ursprung: "neu" }) }),
      kaufVormerkungen: [],
      angebote: opt.angebote ?? [],
      ...(opt.kiGebote ? { kiGebote: opt.kiGebote } : {}),
    },
    rosters: [
      { id: "r-p1", playerId: "p1", teamId: "V1", contractLength: 3 },
      { id: "r-p2", playerId: "p2", teamId: "V1", contractLength: 2 },
      { id: "r-p4", playerId: "p4", teamId: "M1", contractLength: 3 },
    ],
    teams: [
      { teamId: "M1", name: "Team M1", cash: 500, humanControlled: true },
      { teamId: "V1", name: "Team V1", cash: 50, humanControlled: false },
    ],
    players: ["p1", "p2", "p4"].map((id) => ({ id, name: id, marketValue: 70 })),
    transferHistory: [],
    logs: [],
  } as never;
}

const gebot = (teamId: string, mitbieter: number, playerId = "p1") => ({
  seasonId: "season-2",
  matchdayId: "matchday-3",
  verloren: 0,
  gebote: [{ teamId, playerId, besitzerTeamId: "V1", betrag: 72, richtpreis: 70, marktwert: 70, zahlungsbereitschaft: 75, wissensgrad: 1, zweitesGebot: null, mitbieter, stufe: 3, disziplinId: null, stand: "matchday-3" }],
});

const offen = (kaeuferTeamId: string, status = "offen") => ({ id: `a-${kaeuferTeamId}`, seasonId: "season-2", kaeuferTeamId, verkaeuferTeamId: "V1", playerId: "p1", betrag: 60, status });

afterEach(() => {
  welt.preis = { ok: true, richtpreis: 70, marktwert: 70, richtpreisNormal: 70, sicht: null };
  welt.aufrufe = [];
  welt.beziehung = new Map();
  welt.intent = null;
  welt.alter = null;
  welt.staerke = 0.5;
});

describe("Mitbieter: nur echte Interessenten", () => {
  it("ohne Gebote und Angebote gibt es keinen Mitbieter und keinen Aufschlag", () => {
    const i = interessenFuer(spielstand(), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" });
    expect(i.mitbieter).toBe(0);
    expect(i.nachfrage).toBe(1);
    expect(i.gruende).toEqual([]);
    expect(i.spielraumFaktor).toBe(1);
  });

  it("KI-Gebote zaehlen: der Sieger plus seine Mitbieter; ist der Kaeufer selbst der Sieger, nur die anderen", () => {
    const gs = spielstand({ kiGebote: gebot("K1", 2) });
    expect(mitbieterFuer(gs, { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" })).toBe(3);
    expect(mitbieterFuer(gs, { kaeuferTeamId: "K1", verkaeuferTeamId: "V1", playerId: "p1" })).toBe(2);
    expect(mitbieterFuer(gs, { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p2" })).toBe(0);
  });

  it("offene Angebote anderer Teams zaehlen, das eigene und erledigte nicht; Gebote einer anderen Saison nie", () => {
    const gs = spielstand({ angebote: [offen("K2"), offen("M1"), offen("K3", "abgelehnt"), offen("K4", "gegenforderung")] });
    expect(mitbieterFuer(gs, { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" })).toBe(2);
    const alt = spielstand({ kiGebote: { ...gebot("K1", 1), seasonId: "season-1" } });
    expect(mitbieterFuer(alt, { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" })).toBe(0);
  });

  it("die Nachfrage steigt um 6 % je Mitbieter, hoechstens 1,24; der Verkaeufer gibt weniger nach", () => {
    const eins = interessenFuer(spielstand({ kiGebote: gebot("K1", 0) }), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" });
    expect(eins.mitbieter).toBe(1);
    expect(eins.nachfrage).toBeCloseTo(1.06, 4);
    expect(eins.spielraumFaktor).toBeCloseTo(0.8, 4);
    const viele = interessenFuer(spielstand({ kiGebote: gebot("K1", 9) }), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" });
    expect(viele.mitbieter).toBe(INTERESSEN.mitbieterMax);
    expect(viele.nachfrage).toBeCloseTo(INTERESSEN.nachfrageMax, 4);
    expect(viele.spielraumFaktor).toBeCloseTo(INTERESSEN.spielraumMin, 4);
  });

  it("die Saetze nennen keine Zahl ueber zwei", () => {
    expect(mitbieterSatz(0)).toBeNull();
    expect(mitbieterSatz(1)).toMatch(/Ein anderer Klub/);
    expect(mitbieterSatz(2)).toMatch(/Zwei/);
    expect(mitbieterSatz(4)).toMatch(/Mehrere/);
    expect(mitbieterSatz(4)).not.toMatch(/\d/);
    expect(mitbieterSatz(1, pronomen("f"))).toBe("Ein anderer Klub fragt auch nach ihr.");
    expect(mitbieterSatz(4, pronomen("f"))).toBe("Mehrere Klubs wollen sie.");
    expect(wechselSaetze(pronomen("f")).unzufrieden).toMatch(/^Sie ist unzufrieden/);
    expect(wechselSaetze(pronomen("n")).willWeg).toMatch(/^Es will weg/);
  });
});

describe("Rivale und Wechselwunsch", () => {
  it("ein Rivale (Beziehung des Verkaeufers -4) zahlt 6 %, bei -5 8 %; andersherum zaehlt nicht; der Verkaeufer gibt weniger nach", () => {
    welt.beziehung.set("V1->M1", -4);
    const normal = interessenFuer(spielstand(), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" });
    expect(normal.rivale).toBe(true);
    expect(normal.nachfrage).toBeCloseTo(1.06, 4);
    expect(normal.spielraumFaktor).toBeCloseTo(INTERESSEN.spielraumRivale, 4);
    expect(normal.gruende.map((g) => g.art)).toEqual(["rivale"]);
    welt.beziehung.set("V1->M1", -5);
    expect(interessenFuer(spielstand(), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" }).nachfrage).toBeCloseTo(1.08, 4);
    welt.beziehung = new Map([["M1->V1", -5]]);
    expect(interessenFuer(spielstand(), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" }).rivale).toBe(false);
    welt.beziehung = new Map([["V1->M1", -3]]);
    expect(interessenFuer(spielstand(), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" }).rivale).toBe(false);
  });

  it("Mitbieter und Rivale zusammen: Faktoren multiplizieren, Gruende stehen beide da", () => {
    welt.beziehung.set("V1->M1", -4);
    const i = interessenFuer(spielstand({ kiGebote: gebot("K1", 0) }), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" });
    expect(i.nachfrage).toBeCloseTo(1.06 * 1.06, 3);
    expect(i.gruende.map((g) => g.art)).toEqual(["mitbieter", "rivale"]);
  });

  it("unzufrieden (denkt an Wechsel) 0,85, will weg 0,75: billiger, der Verkaeufer gibt eher nach", () => {
    welt.intent = "considering_exit";
    const u = interessenFuer(spielstand(), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" });
    expect(u).toMatchObject({ wechsel: "unzufrieden", wechselwunsch: 0.85, druck: true });
    welt.intent = "refuses_extension";
    const w = interessenFuer(spielstand(), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" });
    expect(w).toMatchObject({ wechsel: "willWeg", wechselwunsch: 0.75, druck: true });
    expect(w.gruende[0]!.art).toBe("wechselwunsch");
  });

  it("Veteran beim kleinen Klub geht etwas billiger; jung oder beim starken Klub nicht", () => {
    welt.alter = 33;
    welt.staerke = 0.2;
    const v = interessenFuer(spielstand(), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" });
    expect(v).toMatchObject({ wechsel: "ehrgeiz", wechselwunsch: INTERESSEN.ehrgeiz, druck: false });
    welt.alter = 27;
    expect(interessenFuer(spielstand(), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" }).wechsel).toBe("keiner");
    welt.alter = 33;
    welt.staerke = 0.8;
    expect(interessenFuer(spielstand(), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" }).wechsel).toBe("keiner");
  });

  it("die Moral hat Vorrang vor dem Ehrgeiz", () => {
    welt.alter = 33;
    welt.staerke = 0.1;
    welt.intent = "considering_exit";
    expect(interessenFuer(spielstand(), { kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1" }).wechsel).toBe("unzufrieden");
  });
});

describe("Wirkung im Preis (Ablöse-Kern)", () => {
  const basis = { marktwert: 100, bracketFaktor: 1, restSaisons: 3 };
  it("Nachfrage hebt, abgestufter Wechselwunsch senkt den Richtpreis; die Zahl ersetzt den festen Faktor 0,75", () => {
    const neutral = abloeseKern(basis).richtpreis;
    expect(abloeseKern({ ...basis, nachfrage: 1.12 }).richtpreis).toBeGreaterThan(neutral);
    expect(abloeseKern({ ...basis, wechselwunsch: 0.85 }).richtpreis).toBeLessThan(neutral);
    expect(abloeseKern({ ...basis, wechselwunsch: 0.85 }).richtpreis).toBeGreaterThan(abloeseKern({ ...basis, wechselwunsch: 0.75 }).richtpreis);
    expect(abloeseKern({ ...basis, wechselwunsch: true }).faktoren.wechselwunsch).toBe(0.75);
    expect(abloeseKern({ ...basis, wechselwunsch: 0.85 }).faktoren.wechselwunsch).toBe(0.85);
  });
});

describe("Spielraum mit Interessen", () => {
  it("Mitbieter verkleinern den Spielraum, Wechselwunsch (Druck) vergroessert ihn; nie unter 0,5 %", () => {
    const basis = { neu: true as const, richtpreis: 100, kasse: 50, jahresgehalt: 100, verkaeuferTeamId: "V1", kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2" };
    const ohne = verhandlungsKontext({ ...basis, druck: false });
    expect(ohne.spielraum).toBeCloseTo(spielraumFuer({ lage: ohne.lage, druck: false, verkaeuferTeamId: "V1", kaeuferTeamId: "M1", playerId: "p1", seasonId: "season-2" }), 4);
    const hart = verhandlungsKontext({ ...basis, druck: false, spielraumFaktor: 0.4 });
    expect(hart.spielraum).toBeLessThan(ohne.spielraum);
    expect(hart.spielraum).toBeGreaterThanOrEqual(0.005);
    const weich = verhandlungsKontext({ ...basis, druck: true });
    expect(weich.spielraum).toBeGreaterThan(ohne.spielraum);
  });
});

describe("im Vorgang: Stempel, Wunsch, Antwort, Verweise", () => {
  const interessenPreis = (mitbieter: number, rivale: boolean) => ({
    ok: true,
    richtpreis: 70,
    marktwert: 70,
    richtpreisNormal: 66,
    sicht: null,
    interessen: {
      mitbieter,
      rivale,
      wechsel: "keiner",
      nachfrage: 1.06,
      wechselwunsch: 1,
      spielraumFaktor: 0.8,
      druck: false,
      gruende: [
        ...(mitbieter > 0 ? [{ art: "mitbieter", text: mitbieterSatz(mitbieter)! }] : []),
        ...(rivale ? [{ art: "rivale", text: "Verkauft wird ungern an einen alten Rivalen, das kostet extra." }] : []),
      ],
    },
  });

  it("der Stempel steuert, ob der Preis die Interessen bekommt (Rueckweg und fehlende Marke: nein)", () => {
    verhandlungsWunschFuer(spielstand(), "M1", "p1");
    expect(welt.aufrufe.at(-1)![5]).toEqual({ kaeuferTeamId: "M1" });
    verhandlungsWunschFuer(spielstand({ interessen: "alt" }), "M1", "p1");
    expect(welt.aufrufe.at(-1)![5]).toBeNull();
    verhandlungsWunschFuer(spielstand({ interessen: null }), "M1", "p1");
    expect(welt.aufrufe.at(-1)![5]).toBeNull();
    expect(verhandlungInteressenAktivFuer(spielstand({ interessen: "alt" }))).toBe(false);
  });

  it("der Wunsch liefert die Zeilen zu den Interessen (leer ohne Interessen)", () => {
    welt.preis = interessenPreis(2, true);
    const w = verhandlungsWunschFuer(spielstand(), "M1", "p1");
    expect(w.ok).toBe(true);
    if (!w.ok) return;
    expect(w.interessen?.map((z) => z.art)).toEqual(["mitbieter", "rivale"]);
    welt.preis = { ok: true, richtpreis: 70, marktwert: 70, richtpreisNormal: 70, sicht: null };
    const leer = verhandlungsWunschFuer(spielstand(), "M1", "p1");
    expect(leer.ok && leer.interessen).toEqual([]);
  });

  it("das Gegenangebot merkt Mitbieter und Rivale, der Verkaeufer verweist darauf, nur wenn es sie gibt", () => {
    welt.preis = interessenPreis(2, true);
    const neu = legeAngebotAn(spielstand(), { kaeuferTeamId: "M1", playerId: "p1", betrag: 60 });
    if (!neu.ok) throw new Error(neu.grund);
    const nach = verwalteAngebote(neu.gameState, { abschluss: false, saveId: null });
    const a = (nach.seasonState.angebote ?? [])[0]!;
    expect(a.status).toBe("gegenforderung");
    expect(a.verhandlungMitbieter).toBe(2);
    expect(a.verhandlungRivale).toBe(true);
    const spruch = verkaeuferSpruch(a, (n) => String(n))!;
    expect(MITBIETER_VERWEIS.some((satz) => spruch.includes(satz))).toBe(true);

    const nurRivale = verkaeuferSpruch({ ...a, verhandlungMitbieter: 0 }, (n) => String(n))!;
    expect(RIVALE_VERWEIS.some((satz) => nurRivale.includes(satz))).toBe(true);
    const keine = verkaeuferSpruch({ ...a, verhandlungMitbieter: 0, verhandlungRivale: null }, (n) => String(n))!;
    expect([...MITBIETER_VERWEIS, ...RIVALE_VERWEIS].some((satz) => keine.includes(satz))).toBe(false);
  });

  it("ohne Interessen im Preis bleiben die Felder leer", () => {
    const neu = legeAngebotAn(spielstand({ interessen: "alt" }), { kaeuferTeamId: "M1", playerId: "p1", betrag: 60 });
    if (!neu.ok) throw new Error(neu.grund);
    const nach = verwalteAngebote(neu.gameState, { abschluss: false, saveId: null });
    const a = (nach.seasonState.angebote ?? [])[0]!;
    expect(a.verhandlungMitbieter).toBeUndefined();
  });
});

describe("Ton-Waechter", () => {
  it("keine Beleidigungen mit Behinderung in den neuen Saetzen", () => {
    const verboten = /behindert|spast|idiot|krüppel|mongo/i;
    for (const satz of [...alleInteressenSaetze(), ...alleVerkaeuferSaetze()]) expect(satz).not.toMatch(verboten);
    expect(alleVerkaeuferSaetze()).toEqual(expect.arrayContaining([...MITBIETER_VERWEIS, ...RIVALE_VERWEIS]));
  });
});

describe("Handgeld nur bei ablösefreien Wechseln (Stempel handgeldNurFrei)", () => {
  const MIT_HANDGELD = () => {
    const gs = {
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-1", matchdayIds: ["season-1-md-1"] },
      seasonState: { seasonId: "season-1", matchdayResults: [], verhandlungRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] }, handgeldRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] } },
      players: Array.from({ length: 20 }, (_, i) => ({ id: `s${i}`, name: `s${i}`, marketValue: 5 + i * 4 })),
      rosters: [{ id: "r1", playerId: "s19", teamId: "V1" }],
    };
    return gs as never;
  };
  const spieler = (gs: { players: Array<{ id: string }> }, id: string) => gs.players.find((p) => p.id === id) as never;

  it("ohne den Stempel zahlt auch ein Kauf mit Ablöse Handgeld (wie bisher); mit dem Stempel nur der Vertragslose", () => {
    const alt = MIT_HANDGELD();
    const vertrag = { jahresgehalt: 20, laufzeit: 3 };
    const mitAbloese = handgeldFuerKauf(alt, spieler(alt as never, "s19"), vertrag);
    expect(mitAbloese?.betrag ?? 0).toBeGreaterThan(0);

    const neu = stempleHandgeldNurFreiNeuesSpiel(MIT_HANDGELD() as never) as never as { seasonState: { handgeldNurFrei?: unknown } };
    expect(neu.seasonState.handgeldNurFrei).toBeTruthy();
    expect(handgeldFuerKauf(neu as never, spieler(neu as never, "s19"), vertrag)).toBeNull();
    // s18 ist in keinem Kader: ein Vertragsloser bekommt sein Handgeld weiter.
    const frei = handgeldFuerKauf(neu as never, spieler(neu as never, "s18"), vertrag);
    expect(frei?.betrag ?? 0).toBeGreaterThan(0);
  });
});
