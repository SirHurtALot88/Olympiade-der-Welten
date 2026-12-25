/**
 * VERHANDLUNG-KLAUSELN (S8, 21.12.): die Forderung des Spielers im Gespraech (Schalter `klausel`), ihr Preis am Gehalt, die Einigung mit Klausel und die Buchung beim Wechsel
 * (Klausel am Kadereintrag bzw. Einsatzpraemie als Vertrag). Zahlen sind Vorschlaege; geprueft wird das VERHALTEN.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({
  staat: null as null | { gameState: Record<string, unknown> },
  /** Antwort der Vorschau (pro Aufruf); `eingaben` merkt sich, was angefragt wurde. */
  vorschau: (_p: Record<string, unknown>): Record<string, unknown> => ({}),
  eingaben: [] as Array<Record<string, unknown>>,
  kaeufe: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/lib/finance/vorstand-budgetfreigabe", () => ({
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));
vi.mock("@/lib/market/angebot-preis", () => ({
  verkaeuferPreis: () => ({ ok: true, richtpreis: 10, marktwert: 10, richtpreisNormal: 10, sicht: null }),
}));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  previewLocalTransfermarktBuy: (params: Record<string, unknown>) => {
    dienst.eingaben.push(params);
    return dienst.vorschau(params);
  },
  executeLocalTransfermarktSell: (params: { activePlayerId: string }) => {
    const gs = dienst.staat!.gameState as { rosters: Array<{ id: string }> };
    dienst.staat!.gameState = { ...gs, rosters: gs.rosters.filter((r) => r.id !== params.activePlayerId) };
    return { activePlayerRemoved: true, netProceeds: 5 };
  },
  executeLocalTransfermarktBuy: (params: { teamId: string; playerId: string }) => {
    dienst.kaeufe.push(params);
    const gs = dienst.staat!.gameState as { rosters: Array<Record<string, unknown>> };
    dienst.staat!.gameState = { ...gs, rosters: [...gs.rosters, { id: `neu-${params.playerId}`, playerId: params.playerId, teamId: params.teamId, contractLength: 3 }] };
    return { activePlayerCreated: true, purchasePrice: 9 };
  },
}));

import { ANGEBOT_FRIST_ABSCHLUESSE, fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { spielerGespraechLesen, spielerGespraechRunde } from "@/lib/market/spieler-gespraech";
import { spielerSpruch } from "@/lib/market/spieler-gespraech-text";
import { SPIELER_KLAUSELN, spielerForderungFuer } from "@/lib/market/spieler-klauseln";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format: "neu" | "alt" = "neu", ursprung = true) => ({ seasonId: "season-2", wechsel: [{ ab: null, format }], ...(ursprung ? { ursprung: "neu" } : {}) });

/** Kaeufer M1 (Mensch, Liga 2) bekommt einen Spieler vom staerkeren V1 (Liga 1). `pid` waehlt, welche Forderung der Hash ergibt. */
function spielstand(pid: string, opt: { klauseln?: "neu" | "alt"; aktuell?: number; angebote?: unknown[] } = {}) {
  const aktuell = opt.aktuell ?? 4;
  const team = (teamId: string, cash: number, mensch: boolean) => ({ teamId, name: `Team ${teamId}`, cash, humanControlled: mensch });
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: aktuell - 1 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      verhandlungRegel: stempel("neu", false),
      transferMitte: stempel("neu", false),
      transferWechsel: stempel("neu", false),
      transferImmer: stempel("neu", false),
      angebotVorgang: stempel("neu", false),
      verhandlungGeduld: stempel(),
      verhandlungSpielraum: stempel(),
      verhandlungSpieler: stempel(),
      verhandlungKlauseln: stempel(opt.klauseln ?? "neu"),
      leagueByTeamId: { V1: "liga1", M1: "liga2" },
      kaufVormerkungen: [],
      contractNegotiationDrafts: [],
      angebote: opt.angebote ?? [],
    },
    rosters: [
      { id: `r-${pid}`, playerId: pid, teamId: "V1", contractLength: 3 },
      { id: "r-m1", playerId: "m1", teamId: "M1", contractLength: 3 },
      { id: "r-m2", playerId: "m2", teamId: "M1", contractLength: 3 },
      { id: "r-m3", playerId: "m3", teamId: "M1", contractLength: 3 },
      { id: "r-v2", playerId: "v2", teamId: "V1", contractLength: 3 },
    ],
    teams: [team("M1", 100, true), team("V1", 50, false)],
    players: [
      { id: pid, name: "Pia", marketValue: 25, rating: 25, traitsPositive: [], traitsNegative: [] },
      { id: "m1", name: "Mia", marketValue: 40, rating: 40 },
      { id: "m2", name: "Max", marketValue: 30, rating: 30 },
      { id: "m3", name: "Moe", marketValue: 20, rating: 20 },
      { id: "v2", name: "Vik", marketValue: 12, rating: 12 },
    ],
    transferHistory: [],
    logs: [],
  } as never;
}

/** Sucht eine Spieler-Id, bei der die gewuenschte Forderung herauskommt. */
function idMit(art: "ausstieg" | "praemie" | null): string {
  for (let i = 0; i < 500; i += 1) {
    const id = `p${i}`;
    if ((spielerForderungFuer(spielstand(id), id, "M1", "V1")?.art ?? null) === art) return id;
  }
  throw new Error("keine Id gefunden");
}

function angebot(pid: string, extra: Record<string, unknown> = {}) {
  return {
    id: "a1",
    seasonId: "season-2",
    anbieterart: "mensch",
    kaeuferTeamId: "M1",
    verkaeuferTeamId: "V1",
    playerId: pid,
    activePlayerId: `r-${pid}`,
    betrag: 12,
    gestelltAm: MD[2],
    status: "angenommen",
    reserviert: 12,
    fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE,
    ...extra,
  };
}

function lauf(gs: unknown) {
  const staat = { gameState: gs as Record<string, unknown> };
  dienst.staat = staat;
  const persistence = {
    getSaveById: () => ({ saveId: "s", status: "active", gameState: staat.gameState }),
    saveSingleplayerState: (_id: string, neu: Record<string, unknown>) => {
      staat.gameState = neu;
    },
  };
  return { staat, persistence: persistence as never };
}

const basisVorschau = (teil: Record<string, unknown> = {}) => ({
  expectedSalary: 20,
  baseExpectedSalary: 20,
  contractLength: 3,
  contractShape: "balanced",
  yearlySalarySchedule: [],
  laufzeitForderung: { wunsch: 3, mindest: 2, abgelehnt: false },
  acceptanceScore: 70,
  verdict: "accept",
  ...teil,
});

const eingabe = { saveId: "s", kaeuferTeamId: "M1", angebotId: "a1" };
const bieten = (klausel?: boolean) => ({ art: "bieten" as const, gehalt: 20, laufzeit: 3, rolle: "stamm" as const, ...(klausel === undefined ? {} : { klausel }) });

afterEach(() => {
  dienst.vorschau = () => ({});
  dienst.eingaben = [];
  dienst.kaeufe = [];
});

/** Die Vorschau zum Gebot: danach rechnet der Server noch eine ohne eigenes Angebot fuer die Anzeige seines Wunsches. */
const letztesGebot = () => dienst.eingaben.filter((eingabeZeile) => eingabeZeile.offeredSalary != null).at(-1);

describe("Gespraech mit Forderung (S8)", () => {
  it("die Ansicht nennt seine Forderung mit Satz und Gehaltsfolge; ohne Forderung bzw. ohne Stempel steht dort null", () => {
    dienst.vorschau = () => basisVorschau();
    const id = idMit("ausstieg");
    const lesen = spielerGespraechLesen(spielstand(id, { angebote: [angebot(id)] }), "s", "M1", "a1");
    if (!lesen.ok) throw new Error(lesen.grund);
    expect(lesen.gespraech.forderung?.art).toBe("ausstieg");
    expect(lesen.gespraech.forderung?.gewaehrtProzent).toBeLessThan(0);
    expect(lesen.gespraech.forderung?.abgelehntProzent).toBeGreaterThanOrEqual(4);
    expect(lesen.gespraech.forderung?.satz).toContain("Ausstiegsklausel");
    expect(lesen.gespraech.forderung?.satz).toContain("Ablöse");
    expect(lesen.gespraech.forderung?.ausstieg?.vielfaches).toBeGreaterThanOrEqual(1.3);
    expect(lesen.gespraech.forderung?.ausstieg?.basis).toBeGreaterThanOrEqual(12);
    const keine = idMit(null);
    const l2 = spielerGespraechLesen(spielstand(keine, { angebote: [angebot(keine)] }), "s", "M1", "a1");
    expect(l2.ok && l2.gespraech.forderung).toBeNull();
    const alt = spielerGespraechLesen(spielstand(id, { klauseln: "alt", angebote: [angebot(id)] }), "s", "M1", "a1");
    expect(alt.ok && alt.gespraech.forderung).toBeNull();
  });

  it("gewaehrt macht ihn billiger, abgelehnt teurer (Faktor an der Vorschau, zusaetzlich zum Rollen-Faktor)", () => {
    dienst.vorschau = () => basisVorschau();
    const id = idMit("praemie");
    const faktor = (klausel: boolean) => {
      dienst.eingaben = [];
      const l = lauf(spielstand(id, { angebote: [angebot(id)] }));
      spielerGespraechRunde({ ...eingabe, persistence: l.persistence }, bieten(klausel));
      return letztesGebot()!.rollenFaktor as number;
    };
    const gewaehrt = faktor(true);
    const abgelehnt = faktor(false);
    expect(gewaehrt).toBeLessThan(abgelehnt);
    expect(abgelehnt / gewaehrt).toBeGreaterThanOrEqual((1 + SPIELER_KLAUSELN.aufschlagMin) / (1 - SPIELER_KLAUSELN.rabatt) - 0.01);
  });

  it("Zusage mit gewaehrter Forderung: die Einigung merkt sich die Art; Wechsel der Antwort beginnt die Runde neu", () => {
    dienst.vorschau = () => basisVorschau();
    const id = idMit("ausstieg");
    const { staat, persistence } = lauf(spielstand(id, { angebote: [angebot(id)] }));
    const r = spielerGespraechRunde({ ...eingabe, persistence }, bieten(true));
    if (!r.ok) throw new Error(r.grund);
    expect(r.gespraech.einig).toMatchObject({ gehalt: 20, klausel: "ausstieg" });
    const ohne = spielerGespraechRunde({ ...eingabe, persistence }, bieten(false));
    if (!ohne.ok) throw new Error(ohne.grund);
    expect(ohne.gespraech.einig?.klausel ?? null).toBeNull();
    expect(staat.gameState).toBeTruthy();
  });

  it("die gewaehlte Hoehe der Klausel (Vielfaches) wandert in Gebot und Einigung und wirkt auf den Preis", () => {
    dienst.vorschau = () => basisVorschau();
    const id = idMit("ausstieg");
    const faktor = (v: number) => {
      dienst.eingaben = [];
      const l = lauf(spielstand(id, { angebote: [angebot(id)] }));
      const r = spielerGespraechRunde({ ...eingabe, persistence: l.persistence }, { ...bieten(true), klauselVielfaches: v });
      if (!r.ok) throw new Error(r.grund);
      expect(r.gespraech.einig?.klauselVielfaches).toBe(v);
      return letztesGebot()!.rollenFaktor as number;
    };
    expect(faktor(2)).toBeGreaterThan(faktor(1.3));
  });

  it("Pronomen und Rollenname folgen dem Geschlecht (Satz der Forderung, Spruch)", () => {
    dienst.vorschau = () => basisVorschau();
    const id = idMit("ausstieg");
    const gs = spielstand(id, { angebote: [angebot(id)] }) as unknown as { players: Array<Record<string, unknown>> };
    const weiblich = { ...(gs as object), players: gs.players.map((p) => (p.id === id ? { ...p, gender: "f" } : p)) } as never;
    const lesen = spielerGespraechLesen(weiblich, "s", "M1", "a1");
    if (!lesen.ok) throw new Error(lesen.grund);
    expect(lesen.gespraech.forderung?.satz).toMatch(/^Sie /);
    expect(lesen.gespraech.forderung?.satz).not.toMatch(/\b(Er|ihn)\b/);
    expect(spielerSpruch("zusage", null, "stamm", null, String, "f")).toContain("Stammspielerin");
    expect(spielerSpruch("zusage", null, "stamm", null, String, "m")).toContain("Stammspieler.");
  });

  it("Ausfuehrung: die gewaehrte Ausstiegsklausel steht danach am Kadereintrag des Kaeufers", () => {
    const id = idMit("ausstieg");
    const einig = { gehalt: 20, laufzeit: 3, form: "balanced", rolle: "stamm", klausel: "ausstieg" };
    const c = lauf(spielstand(id, { aktuell: 11, angebote: [angebot(id, { spieler: { phase: "einig", erwartet: "stamm", einig } })] }));
    const erg = fuehreAngeboteAus({ saveId: "s", persistence: c.persistence, abschluss: false });
    expect(erg.map((e) => e.ergebnis)).toEqual(["ausgefuehrt"]);
    const rosters = (c.staat.gameState as { rosters: Array<{ playerId: string; teamId: string; ausstiegsKlausel?: { betrag: number } }> }).rosters;
    const neu = rosters.find((r) => r.playerId === id && r.teamId === "M1")!;
    expect(neu.ausstiegsKlausel?.betrag).toBeGreaterThanOrEqual(12 * 1.3 - 0.5);
    expect(dienst.kaeufe[0]!.rollenFaktor as number).toBeLessThan(1);
  });

  it("Ausfuehrung: die gewaehrte Einsatzpraemie wird ein Vertrag des Kaeufers; abgelehnt gibt es keinen und das Gehalt wird teurer gerechnet", () => {
    const id = idMit("praemie");
    const einig = { gehalt: 20, laufzeit: 3, form: "balanced", rolle: "stamm", klausel: "praemie" };
    const c = lauf(spielstand(id, { aktuell: 11, angebote: [angebot(id, { spieler: { phase: "einig", erwartet: "stamm", einig } })] }));
    fuehreAngeboteAus({ saveId: "s", persistence: c.persistence, abschluss: false });
    const vertraege = (c.staat.gameState as { seasonState: { klauselVertraege?: Array<{ art: string; zahlerTeamId: string; einsaetze: number }> } }).seasonState.klauselVertraege ?? [];
    expect(vertraege).toHaveLength(1);
    expect(vertraege[0]).toMatchObject({ art: "einsatz_praemie", zahlerTeamId: "M1", einsaetze: SPIELER_KLAUSELN.praemieEinsaetze });

    dienst.kaeufe = [];
    const abgelehnt = { ...einig, klausel: null };
    const d = lauf(spielstand(id, { aktuell: 11, angebote: [angebot(id, { spieler: { phase: "einig", erwartet: "stamm", einig: abgelehnt } })] }));
    fuehreAngeboteAus({ saveId: "s", persistence: d.persistence, abschluss: false });
    expect((d.staat.gameState as { seasonState: { klauselVertraege?: unknown[] } }).seasonState.klauselVertraege ?? []).toHaveLength(0);
    expect(dienst.kaeufe[0]!.rollenFaktor as number).toBeGreaterThan(1);
  });

  it("Ausfuehrung: was man von sich aus angeboten hat (VERTRAGS_PUNKTE) steht nach dem Wechsel am Kader und bei den Vertraegen", () => {
    const id = idMit(null);
    const einig = { gehalt: 20, laufzeit: 3, form: "balanced", rolle: "stamm", klausel: null, freiwillig: { ausstiegVielfaches: 2, einsatzPraemie: true } };
    const c = lauf(spielstand(id, { aktuell: 11, angebote: [angebot(id, { spieler: { phase: "einig", erwartet: "stamm", einig } })] }));
    fuehreAngeboteAus({ saveId: "s", persistence: c.persistence, abschluss: false });
    const stand = c.staat.gameState as {
      rosters: Array<{ playerId: string; teamId: string; ausstiegsKlausel?: { betrag: number } }>;
      seasonState: { klauselVertraege?: Array<{ art: string; zahlerTeamId: string }> };
    };
    expect(stand.rosters.find((r) => r.playerId === id && r.teamId === "M1")!.ausstiegsKlausel?.betrag).toBeGreaterThan(0);
    expect(stand.seasonState.klauselVertraege).toMatchObject([{ art: "einsatz_praemie", zahlerTeamId: "M1" }]);
    expect(dienst.kaeufe[0]!.rollenFaktor as number).toBeLessThan(1);
  });
});
