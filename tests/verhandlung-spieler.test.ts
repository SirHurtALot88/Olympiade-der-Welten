/**
 * VERHANDLUNG-SPIELER (S5, 21.12., Stempel `verhandlungSpieler`, Doku `docs/regeln/verhandlung-spieler.md`): Kaderrollen wie im Football Manager,
 * Spielergespraech nach der Klub-Einigung (Gehalt, Laufzeit, Rolle), Nein mit Freigabe des Geldes, Frist ohne Gespraech, Ausfuehrung mit seinen Bedingungen,
 * Rollen-Versprechen als Einsaetze-Forderung. Die Zahlen sind Vorschlaege; geprueft wird das VERHALTEN, nicht die Quoten.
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

import { ANGEBOT_FRIST_ABSCHLUESSE, SPIELER_GESPRAECH_FRIST, fuehreAngeboteAus, spielerGespraechOffen, verhandlungSpielerAktiv, verwalteAngebote } from "@/lib/market/angebot-vorgang";
import { angebotReserviert } from "@/lib/market/angebot-lesen";
import {
  GEDULD_SPIELER,
  KADERROLLEN,
  ROLLEN_PREIS,
  SPIELER_NEIN_W,
  altePromisedRole,
  hatEgoAnspruch,
  nimmtTieferRolleGelassen,
  rolleMitEgo,
  rolleNachRang,
  rollenFaktor,
  rollenInfo,
  geduldKosten,
  geduldStartFuer,
  rollenStufen,
  sollEinsaetze,
  unterbietung,
} from "@/lib/market/kaderrolle";
import { erwarteteRolleFuerWechsel, spielerGespraechLesen, spielerGespraechRunde } from "@/lib/market/spieler-gespraech";
import { ROLLEN_VERSPRECHEN_QUELLE, buildPlayerDemandsForContext } from "@/lib/morale/player-demands-service";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format: "neu" | "alt" = "neu", ursprung = true) => ({ seasonId: "season-2", wechsel: [{ ab: null, format }], ...(ursprung ? { ursprung: "neu" } : {}) });

type Opt = { aktuell?: number; spieler?: "neu" | "alt" | null; angebote?: unknown[]; ki?: boolean; traits?: string[] };

/** Kaeufer M1 (Mensch) hat vier Spieler (Staerke 40/30/20/10); der gesuchte p1 beim Verkaeufer V1 liegt dazwischen. */
function spielstand(opt: Opt = {}) {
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
      ...(opt.spieler === null ? {} : { verhandlungSpieler: stempel(opt.spieler ?? "neu") }),
      kaufVormerkungen: [],
      contractNegotiationDrafts: [],
      angebote: opt.angebote ?? [],
    },
    rosters: [
      { id: "r-p1", playerId: "p1", teamId: "V1", contractLength: 3 },
      { id: "r-m1", playerId: "m1", teamId: "M1", contractLength: 3 },
      { id: "r-m2", playerId: "m2", teamId: "M1", contractLength: 3 },
      { id: "r-m3", playerId: "m3", teamId: "M1", contractLength: 3 },
      { id: "r-m4", playerId: "m4", teamId: "M1", contractLength: 3 },
      { id: "r-v2", playerId: "v2", teamId: "V1", contractLength: 3 },
    ],
    teams: [team("M1", 100, !opt.ki), team("V1", 50, false)],
    players: [
      { id: "p1", name: "Pia", marketValue: 25, rating: 25, traitsPositive: opt.traits ?? [], traitsNegative: [] },
      { id: "m1", name: "Mia", marketValue: 40, rating: 40 },
      { id: "m2", name: "Max", marketValue: 30, rating: 30 },
      { id: "m3", name: "Moe", marketValue: 20, rating: 20 },
      { id: "m4", name: "Mel", marketValue: 10, rating: 10 },
      { id: "v2", name: "Vik", marketValue: 12, rating: 12 },
    ],
    transferHistory: [],
    logs: [],
  } as never;
}

function angebot(extra: Record<string, unknown> = {}) {
  return {
    id: "a1",
    seasonId: "season-2",
    anbieterart: "mensch",
    kaeuferTeamId: "M1",
    verkaeuferTeamId: "V1",
    playerId: "p1",
    activePlayerId: "r-p1",
    betrag: 12,
    gestelltAm: MD[2],
    status: "angenommen",
    reserviert: 12,
    fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE,
    ...extra,
  };
}

type Eintrag = { id: string; status: string; grund?: string; reserviert: number; spieler?: Record<string, unknown> };
const liste = (gs: unknown) => (gs as { seasonState: { angebote: Eintrag[] } }).seasonState.angebote;

/** Persistenz im Speicher: der Spielstand liegt in `staat`, jede Runde schreibt ihn zurueck. */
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

afterEach(() => {
  delete process.env.OLY_VERHANDLUNG_SPIELER;
  dienst.vorschau = () => ({});
  dienst.eingaben = [];
  dienst.kaeufe = [];
});

/** Die Vorschau zum Gebot: danach rechnet der Server noch eine ohne eigenes Angebot fuer die Anzeige seines Wunsches. */
const letztesGebot = () => dienst.eingaben.filter((eingabeZeile) => eingabeZeile.offeredSalary != null).at(-1);

describe("Kaderrollen (rein)", () => {
  it("sechs Rollen wie im FM, die Einsatzquote faellt von Star bis Reserve, die Strafe wird milder", () => {
    expect(KADERROLLEN.map((r) => r.key)).toEqual(["star", "schluessel", "stamm", "rotation", "ersatz", "reserve"]);
    for (let i = 1; i < KADERROLLEN.length; i++) {
      expect(KADERROLLEN[i]!.quote).toBeLessThan(KADERROLLEN[i - 1]!.quote);
      expect(KADERROLLEN[i]!.moralStrafe).toBeGreaterThan(KADERROLLEN[i - 1]!.moralStrafe);
    }
  });

  it("Rolle nach Rang: bei 14 Spielern Rang 1 Star, dann Schluessel, Stamm, Rotation, Ersatz, Reserve", () => {
    const rollen = Array.from({ length: 14 }, (_, i) => rolleNachRang(i + 1, 14));
    expect(rollen[0]).toBe("star");
    expect(rollen[13]).toBe("reserve");
    // nie eine bessere Rolle fuer einen schlechteren Rang
    const index = (r: string) => KADERROLLEN.findIndex((k) => k.key === r);
    for (let i = 1; i < rollen.length; i++) expect(index(rollen[i]!)).toBeGreaterThanOrEqual(index(rollen[i - 1]!));
    expect(new Set(rollen).size).toBe(6);
  });

  it("Ego hebt die erwartete Rolle um eine Stufe (nie ueber Star), Bescheidene nehmen eine tiefere gelassen", () => {
    expect(rolleMitEgo("stamm", true)).toBe("schluessel");
    expect(rolleMitEgo("star", true)).toBe("star");
    expect(rolleMitEgo("stamm", false)).toBe("stamm");
    expect(hatEgoAnspruch({ traitsPositive: ["Diva"], traitsNegative: [] })).toBe(true);
    expect(hatEgoAnspruch({ traitsPositive: [], traitsNegative: ["egomaniac"] })).toBe(true);
    expect(hatEgoAnspruch({ traitsPositive: ["loyal"], traitsNegative: [] })).toBe(false);
    expect(nimmtTieferRolleGelassen({ traitsPositive: ["humble"], traitsNegative: [] })).toBe(true);
    expect(hatEgoAnspruch(null)).toBe(false);
  });

  it("Rollen-Preis: mehr Rolle macht billiger (je Stufe), weniger teurer, begrenzt, Bescheidene zahlen nur den halben Aufschlag", () => {
    expect(rollenFaktor("stamm", "stamm")).toBe(1);
    expect(rollenFaktor("stamm", "schluessel")).toBeCloseTo(1 - ROLLEN_PREIS.rabattJeStufe, 6);
    expect(rollenFaktor("stamm", "star")).toBeCloseTo(1 - 2 * ROLLEN_PREIS.rabattJeStufe, 6);
    expect(rollenFaktor("reserve", "star")).toBeCloseTo(1 - ROLLEN_PREIS.maxStufenHoeher * ROLLEN_PREIS.rabattJeStufe, 6);
    expect(rollenFaktor("stamm", "rotation")).toBeCloseTo(1 + ROLLEN_PREIS.aufschlagJeStufe, 6);
    expect(rollenFaktor("star", "reserve")).toBeCloseTo(1 + ROLLEN_PREIS.maxStufenTiefer * ROLLEN_PREIS.aufschlagJeStufe, 6);
    expect(rollenFaktor("stamm", "rotation", true)).toBeCloseTo(1 + ROLLEN_PREIS.aufschlagJeStufe / 2, 6);
    expect(rollenStufen("reserve", "star")).toBe(ROLLEN_PREIS.maxStufenHoeher);
    // Der Rabatt bleibt klein genug, dass das Versprechen kein Schnaeppchen ist (Faktor wird im Kauf auf 0,85 bis 1,2 geklemmt).
    expect(rollenFaktor("reserve", "star")).toBeGreaterThan(0.9);
  });

  it("Soll-Einsaetze: Quote mal Spieltage (hoechstens ein Einsatz je Spieltag), mindestens 1, Star deutlich ueber Ersatz", () => {
    expect(sollEinsaetze(0.5, 10)).toBe(5);
    expect(sollEinsaetze(0.2, 10)).toBe(2);
    expect(sollEinsaetze(rollenInfo("stamm").quote, 20)).toBe(10);
    expect(sollEinsaetze(rollenInfo("star").quote, 20)).toBe(15);
    expect(sollEinsaetze(1.5, 20)).toBe(20);
    expect(sollEinsaetze(0.0001, 10)).toBe(1);
    expect(sollEinsaetze(rollenInfo("star").quote, 10)).toBeGreaterThan(sollEinsaetze(rollenInfo("ersatz").quote, 10) * 3);
  });

  it("die alten Rollen bleiben fuer Moral- und Vertragsbausteine stimmig", () => {
    expect(["star", "schluessel", "stamm"].map((r) => altePromisedRole(r as never))).toEqual(["starter", "starter", "starter"]);
    expect(altePromisedRole("rotation")).toBe("rotation");
    expect(altePromisedRole("ersatz")).toBe("bench");
    expect(altePromisedRole("reserve")).toBe("prospect");
  });
});

describe("Erwartete Rolle im neuen Kader", () => {
  it("richtet sich nach der Staerke im Vergleich zum Kader des Kaeufers; Egomane eine Stufe hoeher", () => {
    const nuechtern = erwarteteRolleFuerWechsel(spielstand(), "p1", "M1")!;
    // p1 (25) liegt hinter m1 (40) und m2 (30): Rang 3 von 5.
    expect(nuechtern.rang).toBe(3);
    expect(nuechtern.kader).toBe(5);
    expect(nuechtern.rolle).toBe(nuechtern.nachStaerke);
    const ego = erwarteteRolleFuerWechsel(spielstand({ traits: ["egomaniac"] }), "p1", "M1")!;
    const index = (r: string) => KADERROLLEN.findIndex((k) => k.key === r);
    expect(index(ego.rolle)).toBe(Math.max(0, index(nuechtern.rolle) - 1));
  });
});

describe("Stempel und Aktivierung", () => {
  it("ohne Stempel, mit Rueckweg alt und ohne Ursprung redet er nicht mit", () => {
    expect(verhandlungSpielerAktiv(spielstand())).toBe(true);
    expect(verhandlungSpielerAktiv(spielstand({ spieler: null }))).toBe(false);
    expect(verhandlungSpielerAktiv(spielstand({ spieler: "alt" }))).toBe(false);
    process.env.OLY_VERHANDLUNG_SPIELER = "alt-sofort";
    expect(verhandlungSpielerAktiv(spielstand())).toBe(false);
  });

  it("das Gespraech wartet nur bei Menschen, angenommenem Geschaeft und offener Frist", () => {
    const gs = spielstand({ angebote: [angebot()] });
    expect(spielerGespraechOffen(gs, liste(gs)[0] as never)).toBe(true);
    expect(spielerGespraechOffen(spielstand({ angebote: [angebot()], ki: true }), angebot() as never)).toBe(false);
    expect(spielerGespraechOffen(gs, angebot({ status: "offen" }) as never)).toBe(false);
    expect(spielerGespraechOffen(gs, angebot({ spieler: { phase: "einig" } }) as never)).toBe(false);
    expect(spielerGespraechOffen(gs, angebot({ spieler: { phase: "offen", fristRest: 0 } }) as never)).toBe(false);
    expect(spielerGespraechOffen(spielstand({ spieler: null, angebote: [angebot()] }), angebot() as never)).toBe(false);
  });
});

describe("Spielergespraech: Runden", () => {
  const eingabe = { saveId: "s", kaeuferTeamId: "M1", angebotId: "a1" };
  const bieten = (gehalt = 20, laufzeit = 3, rolle: "star" | "stamm" | "ersatz" = "stamm") => ({ art: "bieten" as const, gehalt, laufzeit, rolle });

  it("LESEN: zeigt Wunsch, erwartete Rolle und sechs Rollen mit Einsaetzen und Gehaltswirkung, aendert nichts", () => {
    dienst.vorschau = () => basisVorschau();
    const gs = spielstand({ angebote: [angebot()] });
    const r = spielerGespraechLesen(gs, "s", "M1", "a1");
    if (!r.ok) throw new Error(r.grund);
    expect(r.gespraech.wunsch).toMatchObject({ gehalt: 20, laufzeit: 3, mindestLaufzeit: 2 });
    expect(r.gespraech.rollen).toHaveLength(6);
    const erwartet = r.gespraech.rollen.filter((x) => x.erwartet);
    expect(erwartet).toHaveLength(1);
    expect(erwartet[0]!.gehaltAbweichungProzent).toBe(0);
    const einsaetze = r.gespraech.rollen.map((x) => x.einsaetze);
    expect([...einsaetze].sort((a, b) => b - a)).toEqual(einsaetze);
    // Mehr Rolle als erwartet: billiger; weniger: teurer.
    const nach = (key: string) => r.gespraech.rollen.find((x) => x.key === key)!.gehaltAbweichungProzent;
    expect(nach("star")).toBeLessThan(0);
    expect(nach("reserve")).toBeGreaterThan(0);
    expect(r.gameState).toBe(gs);
  });

  it("LESEN: ohne Regel, fremdes oder nicht angenommenes Angebot gibt es kein Gespraech", () => {
    dienst.vorschau = () => basisVorschau();
    expect(spielerGespraechLesen(spielstand({ spieler: null, angebote: [angebot()] }), "s", "M1", "a1")).toEqual({ ok: false, grund: "regel_aus" });
    expect(spielerGespraechLesen(spielstand({ angebote: [angebot()] }), "s", "K9", "a1")).toEqual({ ok: false, grund: "nicht_dein_angebot" });
    expect(spielerGespraechLesen(spielstand({ angebote: [angebot({ status: "offen" })] }), "s", "M1", "a1")).toEqual({ ok: false, grund: "kein_gespraech" });
    expect(spielerGespraechLesen(spielstand({ angebote: [angebot()] }), "s", "M1", "x")).toEqual({ ok: false, grund: "angebot_unbekannt" });
  });

  it("Zusage: Gebot passt, die Einigung steht mit Gehalt, Laufzeit, Form und Rolle; das Geschaeft bleibt angenommen", () => {
    dienst.vorschau = () => basisVorschau({ verdict: "accept" });
    const { staat, persistence } = lauf(spielstand({ angebote: [angebot()] }));
    const r = spielerGespraechRunde({ ...eingabe, persistence }, bieten(21, 4, "star"));
    if (!r.ok) throw new Error(r.grund);
    expect(r.gespraech.phase).toBe("einig");
    expect(r.gespraech.einig).toMatchObject({ gehalt: 21, laufzeit: 4, rolle: "star" });
    expect(liste(staat.gameState)[0]).toMatchObject({ status: "angenommen", reserviert: 12 });
    // Gedaechtnis wie am Tisch: der Verhandlungsentwurf steht im Spielstand.
    expect((staat.gameState as { seasonState: { contractNegotiationDrafts: unknown[] } }).seasonState.contractNegotiationDrafts).toHaveLength(1);
  });

  it("Zahlungsplan: Vorgabe ist sein Wunsch, ein gewählter Plan wird gebucht", () => {
    dienst.vorschau = (p) => basisVorschau({ contractShape: (p.contractShape as string) ?? "balanced", contractPreference: { shapePreference: "back_loaded" } });
    const ohne = lauf(spielstand({ angebote: [angebot()] }));
    const wunsch = spielerGespraechRunde({ ...eingabe, persistence: ohne.persistence }, bieten(21, 4, "stamm"));
    if (!wunsch.ok) throw new Error(wunsch.grund);
    expect(wunsch.gespraech.einig).toMatchObject({ form: "back_loaded" });
    const gewaehlt = lauf(spielstand({ angebote: [angebot()] }));
    const vorne = spielerGespraechRunde({ ...eingabe, persistence: gewaehlt.persistence }, { ...bieten(21, 4, "stamm"), form: "front_loaded" });
    if (!vorne.ok) throw new Error(vorne.grund);
    expect(vorne.gespraech.einig).toMatchObject({ form: "front_loaded" });
    expect(letztesGebot()?.contractShape).toBe("front_loaded");
  });

  it("die Rolle skaliert seine FORDERUNG (Faktor an der Vorschau), nie das gebotene Gehalt", () => {
    dienst.vorschau = () => basisVorschau();
    const { persistence } = lauf(spielstand({ angebote: [angebot()] }));
    spielerGespraechRunde({ ...eingabe, persistence }, bieten(20, 3, "star"));
    const anfrage = letztesGebot()!;
    expect(anfrage.offeredSalary).toBe(20);
    expect(anfrage.rollenFaktor as number).toBeLessThan(1);
    expect(anfrage.purchasePriceOverride).toBe(12);
    dienst.eingaben = [];
    const { persistence: p2 } = lauf(spielstand({ angebote: [angebot()] }));
    spielerGespraechRunde({ ...eingabe, persistence: p2 }, bieten(20, 3, "ersatz"));
    expect(letztesGebot()!.rollenFaktor as number).toBeGreaterThan(1);
  });

  it("Gegenforderung kostet Geduld, mit gegen_annehmen steht die Einigung zu SEINEM Gehalt und MEINER Rolle", () => {
    dienst.vorschau = () => basisVorschau({ verdict: "counter_money", counterSalary: 23 });
    const { staat, persistence } = lauf(spielstand({ angebote: [angebot()] }));
    const eins = spielerGespraechRunde({ ...eingabe, persistence }, bieten(18, 3, "stamm"));
    if (!eins.ok) throw new Error(eins.grund);
    expect(eins.gespraech.phase).toBe("offen");
    expect(eins.gespraech.antwort).toBe("gegen");
    expect(eins.gespraech.gegen).toMatchObject({ gehalt: 23 });
    const kosten = geduldKosten("gegen", { unterbietung: 0, rollenStufenTiefer: Math.max(0, -rollenStufen(eins.gespraech.erwartet, "stamm")), ego: false });
    expect(eins.gespraech.geduld).toBe(geduldStartFuer({ traitsPositive: [], traitsNegative: [] }, 70) - kosten);
    const zwei = spielerGespraechRunde({ ...eingabe, persistence }, { art: "gegen_annehmen" });
    if (!zwei.ok) throw new Error(zwei.grund);
    expect(zwei.gespraech.phase).toBe("einig");
    expect(zwei.gespraech.einig).toMatchObject({ gehalt: 23, rolle: "stamm" });
    expect(liste(staat.gameState)[0]!.spieler).toMatchObject({ phase: "einig" });
  });

  it("gegen_annehmen ohne Gegenforderung geht nicht", () => {
    dienst.vorschau = () => basisVorschau();
    const { persistence } = lauf(spielstand({ angebote: [angebot()] }));
    expect(spielerGespraechRunde({ ...eingabe, persistence }, { art: "gegen_annehmen" })).toEqual({ ok: false, grund: "keine_gegenforderung" });
  });

  it("Rollenwechsel mitten im Gespraech setzt sein letztes Geld-Wort zurueck (Trotz bleibt)", () => {
    dienst.vorschau = () => basisVorschau({ verdict: "counter_money", counterSalary: 23 });
    const { staat, persistence } = lauf(spielstand({ angebote: [angebot()] }));
    spielerGespraechRunde({ ...eingabe, persistence }, bieten(18, 3, "stamm"));
    const draft0 = (staat.gameState as { seasonState: { contractNegotiationDrafts: Array<{ status: string }> } }).seasonState.contractNegotiationDrafts[0]!;
    expect(draft0.status).toBe("countered");
    dienst.vorschau = (p) => {
      // Beim Anfragen mit neuer Rolle ist der Entwurf schon zurueckgesetzt.
      const d = (staat.gameState as { seasonState: { contractNegotiationDrafts: Array<{ status: string; lastCounterSalary: number | null }> } }).seasonState.contractNegotiationDrafts[0]!;
      expect(d.status).toBe("accepted_pending_confirm");
      expect(d.lastCounterSalary).toBeNull();
      return basisVorschau({ verdict: "accept", offeredSalary: p.offeredSalary });
    };
    const r = spielerGespraechRunde({ ...eingabe, persistence }, bieten(18, 3, "star"));
    if (!r.ok) throw new Error(r.grund);
    expect(r.gespraech.phase).toBe("einig");
  });

  it("Lowball kostet viel Geduld, je unverschaemter desto mehr; bei leerer Geduld sagt er nein", () => {
    dienst.vorschau = () => basisVorschau({ verdict: "reject_lowball", offerRatio: 0.4 });
    const { persistence } = lauf(spielstand({ angebote: [angebot()] }));
    const eins = spielerGespraechRunde({ ...eingabe, persistence }, bieten(2));
    if (!eins.ok) throw new Error(eins.grund);
    const kosten = geduldKosten("lowball", { unterbietung: 0.6, rollenStufenTiefer: Math.max(0, -rollenStufen(eins.gespraech.erwartet, "stamm")), ego: false });
    expect(eins.gespraech).toMatchObject({ phase: "offen", antwort: "lowball", geduld: geduldStartFuer({ traitsPositive: [], traitsNegative: [] }, 70) - kosten });
    let r = eins;
    for (let i = 0; i < 4 && r.ok && r.gespraech.phase === "offen"; i++) r = spielerGespraechRunde({ ...eingabe, persistence }, bieten(2));
    if (!r.ok) throw new Error(r.grund);
    expect(r.gespraech).toMatchObject({ phase: "nein", neinGrund: "geduld" });
  });

  it("jeder Spieler startet mit eigener Geduld: Egomane wenig, Bescheidener viel, schwacher Wechselwille kostet", () => {
    const traits = (t: string[]) => ({ traitsPositive: t, traitsNegative: [] as string[] });
    const normal = geduldStartFuer(traits([]), 60);
    expect(geduldStartFuer(traits(["egomaniac"]), 60)).toBeLessThan(normal - 20);
    expect(geduldStartFuer(traits(["ambitious"]), 60)).toBeLessThan(normal);
    expect(geduldStartFuer(traits(["humble"]), 60)).toBeGreaterThan(normal);
    expect(geduldStartFuer(traits([]), 30)).toBeLessThan(normal);
    expect(geduldStartFuer(traits(["humble"]), 90)).toBeLessThanOrEqual(GEDULD_SPIELER.max);
    expect(geduldStartFuer(traits(["diva"]), 10)).toBeGreaterThanOrEqual(GEDULD_SPIELER.min);
  });

  it("die Gespraechs-Anzeige startet mit der Geduld DIESES Spielers", () => {
    dienst.vorschau = () => basisVorschau({ acceptanceScore: 60 });
    const ego = spielerGespraechLesen(spielstand({ angebote: [angebot()], traits: ["egomaniac"] }), "s", "M1", "a1");
    const brav = spielerGespraechLesen(spielstand({ angebote: [angebot()], traits: ["humble"] }), "s", "M1", "a1");
    if (!ego.ok || !brav.ok) throw new Error("erwartet ok");
    expect(ego.gespraech.geduld).toBeLessThan(brav.gespraech.geduld - 30);
  });

  it("Geduld-Kosten: je unverschaemter das Gehalt, desto mehr; eine Rolle unter dem Wunsch kostet extra, Egomanen mehr; Lowball mehr als Gegenforderung", () => {
    const k = (art: "gegen" | "lowball" | "zu_kurz", u: number, stufen = 0, ego = false) => geduldKosten(art, { unterbietung: u, rollenStufenTiefer: stufen, ego });
    expect(k("gegen", 0.3)).toBeGreaterThan(k("gegen", 0.1));
    expect(k("gegen", 0.1)).toBeGreaterThan(k("gegen", 0));
    expect(k("gegen", 0.1, 2)).toBeGreaterThan(k("gegen", 0.1, 0));
    expect(k("gegen", 0.1, 2, true)).toBeGreaterThan(k("gegen", 0.1, 2, false));
    expect(k("lowball", 0.5)).toBeGreaterThan(k("gegen", 0.5));
    expect(k("zu_kurz", 0)).toBeGreaterThan(0);
    expect(unterbietung(0.8)).toBeCloseTo(0.2, 6);
    expect(unterbietung(1.3)).toBe(0);
    expect(unterbietung(null)).toBe(0);
  });

  it("zu kurze Laufzeit: Gegenforderung mit seiner Mindestlaufzeit, kleiner Geduldverlust", () => {
    dienst.vorschau = () => basisVorschau({ laufzeitForderung: { wunsch: 4, mindest: 3, abgelehnt: true } });
    const { persistence } = lauf(spielstand({ angebote: [angebot()] }));
    const r = spielerGespraechRunde({ ...eingabe, persistence }, bieten(20, 1));
    if (!r.ok) throw new Error(r.grund);
    expect(r.gespraech).toMatchObject({ antwort: "zu_kurz", gegen: { laufzeit: 3 }, geduld: geduldStartFuer({ traitsPositive: [], traitsNegative: [] }, 70) - geduldKosten("zu_kurz", { unterbietung: 0, rollenStufenTiefer: Math.max(0, -rollenStufen(r.gespraech.erwartet, "stamm")), ego: false, fehlendeJahre: 2 }) });
  });

  it("NEIN (selten): zu kleiner Wechselwille, Geld ist es nicht, Affront; die Klub-Einigung faellt weg, das Geld ist frei, der Verlauf nennt es", () => {
    const faelle: Array<[Record<string, unknown>, string]> = [
      [{ acceptanceScore: SPIELER_NEIN_W - 1 }, "wille"],
      [{ verdict: "reject_not_about_money" }, "geld"],
      [{ verdict: "reject_affront" }, "rueckzieher"],
    ];
    for (const [teil, grund] of faelle) {
      dienst.vorschau = () => basisVorschau(teil);
      const { staat, persistence } = lauf(spielstand({ angebote: [angebot()] }));
      const r = spielerGespraechRunde({ ...eingabe, persistence }, bieten());
      if (!r.ok) throw new Error(r.grund);
      expect(r.gespraech).toMatchObject({ phase: "nein", neinGrund: grund });
      expect(liste(staat.gameState)[0]).toMatchObject({ status: "gescheitert", grund: "spieler_nein", reserviert: 0 });
      expect(angebotReserviert(staat.gameState as never, "M1")).toBe(0);
      expect((staat.gameState as { logs: Array<{ message: string }> }).logs.at(-1)!.message).toContain("Pia");
      expect((staat.gameState as { seasonState: { contractNegotiationDrafts: Array<{ status: string }> } }).seasonState.contractNegotiationDrafts[0]!.status).toBe("rejected_bad_experience");
      // Danach laesst er nicht mehr mit sich reden.
      expect(spielerGespraechRunde({ ...eingabe, persistence }, bieten())).toEqual({ ok: false, grund: "spieler_hat_abgelehnt" });
    }
  });

  it("ein Wechselwille genau an der Schwelle reicht noch (nein ist selten)", () => {
    dienst.vorschau = () => basisVorschau({ acceptanceScore: SPIELER_NEIN_W });
    const { persistence } = lauf(spielstand({ angebote: [angebot()] }));
    const r = spielerGespraechRunde({ ...eingabe, persistence }, bieten());
    if (!r.ok) throw new Error(r.grund);
    expect(r.gespraech.phase).toBe("einig");
  });

  it("ungueltige Eingaben (Gehalt 0, Laufzeit 9, unbekannte Rolle) werden abgelehnt, ohne zu schreiben", () => {
    dienst.vorschau = () => basisVorschau();
    const { staat, persistence } = lauf(spielstand({ angebote: [angebot()] }));
    const vorher = staat.gameState;
    expect(spielerGespraechRunde({ ...eingabe, persistence }, bieten(0))).toEqual({ ok: false, grund: "eingabe_ungueltig" });
    expect(spielerGespraechRunde({ ...eingabe, persistence }, bieten(20, 9))).toEqual({ ok: false, grund: "eingabe_ungueltig" });
    expect(spielerGespraechRunde({ ...eingabe, persistence }, { art: "bieten", gehalt: 20, laufzeit: 3, rolle: "kapitaen" as never })).toEqual({ ok: false, grund: "eingabe_ungueltig" });
    expect(staat.gameState).toBe(vorher);
  });

  it("Standard: ohne Gespraech nimmt er seine Standard-Konditionen, ohne Rollenzusage", () => {
    dienst.vorschau = () => basisVorschau();
    const { staat, persistence } = lauf(spielstand({ angebote: [angebot()] }));
    const r = spielerGespraechRunde({ ...eingabe, persistence }, { art: "standard" });
    if (!r.ok) throw new Error(r.grund);
    expect(r.gespraech.phase).toBe("standard");
    expect(liste(staat.gameState)[0]).toMatchObject({ status: "angenommen", reserviert: 12 });
    expect(spielerGespraechOffen(staat.gameState as never, liste(staat.gameState)[0] as never)).toBe(false);
  });
});

describe("Frist und Ausfuehrung", () => {
  it(`ohne Gespraech nimmt er nach ${SPIELER_GESPRAECH_FRIST} Abschluessen bei offenem Fenster die Standard-Konditionen; ausserhalb des Fensters wartet er`, () => {
    const zu = spielstand({ aktuell: 4, angebote: [angebot()] });
    expect(liste(verwalteAngebote(zu, { abschluss: true }))[0]!.spieler ?? null).toBeNull();
    let gs: unknown = spielstand({ aktuell: 11, angebote: [angebot()] });
    gs = verwalteAngebote(gs as never, { abschluss: true });
    expect(liste(gs)[0]!.spieler).toMatchObject({ phase: "offen", fristRest: SPIELER_GESPRAECH_FRIST - 1 });
    gs = verwalteAngebote(gs as never, { abschluss: true });
    expect(liste(gs)[0]!.spieler).toMatchObject({ phase: "standard", fristRest: 0 });
  });

  it("ein offenes Gespraech haelt die Buchung im offenen Fenster an, mit Einigung wird zu SEINEN Bedingungen gebucht und die Rolle versprochen", () => {
    const einig = { gehalt: 21, laufzeit: 4, form: "balanced", rolle: "star" };
    // Offenes Gespraech: nichts wird gebucht.
    const a = lauf(spielstand({ aktuell: 11, angebote: [angebot()] }));
    expect(fuehreAngeboteAus({ saveId: "s", persistence: a.persistence, abschluss: false })).toEqual([]);
    expect(dienst.kaeufe).toHaveLength(0);
    // Mit Einigung: gebucht, Bedingungen kommen an, das Versprechen steht am Kadereintrag.
    const b = lauf(spielstand({ aktuell: 11, angebote: [angebot({ spieler: { phase: "einig", erwartet: "stamm", einig } })] }));
    const ergebnisse = fuehreAngeboteAus({ saveId: "s", persistence: b.persistence, abschluss: false });
    expect(ergebnisse.map((e) => e.ergebnis)).toEqual(["ausgefuehrt"]);
    expect(dienst.kaeufe[0]).toMatchObject({ offeredSalary: 21, contractLength: 4, contractShape: "balanced", promisedRole: "starter" });
    expect(dienst.kaeufe[0]!.rollenFaktor as number).toBeLessThan(1);
    const rosters = (b.staat.gameState as { rosters: Array<{ playerId: string; teamId: string; rollenVersprechen?: { rolle: string; quote: number } }> }).rosters;
    const neu = rosters.find((r) => r.playerId === "p1" && r.teamId === "M1")!;
    expect(neu.rollenVersprechen).toMatchObject({ rolle: "star", quote: rollenInfo("star").quote });
  });

  it("im Standard (nie gesprochen) wird wie bisher gebucht, ohne Rollenzusage", () => {
    const c = lauf(spielstand({ aktuell: 11, angebote: [angebot({ spieler: { phase: "standard" } })] }));
    const ergebnisse = fuehreAngeboteAus({ saveId: "s", persistence: c.persistence, abschluss: false });
    expect(ergebnisse.map((e) => e.ergebnis)).toEqual(["ausgefuehrt"]);
    expect(dienst.kaeufe[0]).not.toHaveProperty("offeredSalary");
    expect(dienst.kaeufe[0]).not.toHaveProperty("promisedRole");
    const rosters = (c.staat.gameState as { rosters: Array<{ playerId: string; rollenVersprechen?: unknown }> }).rosters;
    expect(rosters.find((r) => r.playerId === "p1")!.rollenVersprechen).toBeUndefined();
  });

  it("Rueckweg alt: kein Gespraech haelt die Buchung an", () => {
    const d = lauf(spielstand({ aktuell: 11, spieler: "alt", angebote: [angebot()] }));
    expect(fuehreAngeboteAus({ saveId: "s", persistence: d.persistence, abschluss: false }).map((e) => e.ergebnis)).toEqual(["ausgefuehrt"]);
    expect(dienst.kaeufe[0]).not.toHaveProperty("offeredSalary");
  });
});

describe("Rollen-Versprechen als Einsaetze-Forderung", () => {
  const spieler = { id: "p1", name: "Pia", ovr: 50, disciplineRatings: {}, traitsPositive: [], traitsNegative: [] };
  const kontext = (versprechen: unknown, stempelWert: "neu" | "alt" | null = "neu", einsaetze = 0) => {
    const gs = {
      seasonState: { seasonId: "season-2", ...(stempelWert ? { verhandlungSpieler: stempel(stempelWert) } : {}) },
      rosters: [],
    };
    return {
      seasonId: "season-2",
      teamId: "M1",
      // Fuenf bessere Mitspieler: ohne Versprechen waere Pia Rang 6 und bekaeme gar keine Einsaetze-Forderung.
      rosterPlayers: [spieler, ...[1, 2, 3, 4, 5].map((i) => ({ id: `x${i}`, name: `X${i}`, ovr: 60 + i, disciplineRatings: {}, traitsPositive: [], traitsNegative: [] }))],
      rosterEntries: [{ id: "r1", playerId: "p1", teamId: "M1", ...(versprechen ? { rollenVersprechen: versprechen } : {}) }],
      playerSeasonAppearances: { p1: einsaetze },
      matchdaysElapsed: 5,
      totalMatchdays: 10,
      gameState: gs as never,
    } as never;
  };
  const versprechen = (rolle: "star" | "stamm" | "ersatz") => ({ rolle, quote: rollenInfo(rolle).quote, seasonId: "season-2", gegebenAm: "matchday-4" });
  const forderung = (ctx: never) => buildPlayerDemandsForContext(ctx, spieler as never).find((d) => d.type === "appearances");

  it("das Versprechen setzt das Ziel nach Rolle (Quote mal Spieltage) und die Moral-Werte der Rolle, auch fuer einen Rang-6-Spieler", () => {
    const f = forderung(kontext(versprechen("stamm")))!;
    expect(f.source).toBe(ROLLEN_VERSPRECHEN_QUELLE);
    expect(f.targetValue).toBe(sollEinsaetze(rollenInfo("stamm").quote, 10));
    expect(f.moralePenalty).toBe(rollenInfo("stamm").moralStrafe);
    expect(f.moraleReward).toBe(rollenInfo("stamm").moralLohn);
    expect(f.label).toContain("Stammspieler");
    const star = forderung(kontext(versprechen("star")))!;
    const ersatz = forderung(kontext(versprechen("ersatz")))!;
    expect(star.targetValue).toBeGreaterThan(f.targetValue);
    expect(ersatz.targetValue).toBeLessThan(f.targetValue);
    expect(star.moralePenalty).toBeLessThan(ersatz.moralePenalty);
  });

  it("zu wenig Einsaetze gegenueber dem Soll bis heute ist gefaehrdet, genug erfuellt die Forderung (keine mehr)", () => {
    // Stammspieler (Soll 5 von 10): nach 5 von 10 Spieltagen ohne Einsatz gerade noch erreichbar, aber hinter dem Soll.
    expect(forderung(kontext(versprechen("stamm"), "neu", 0))!.status).toBe("at_risk");
    // Star (Soll 8): ohne Einsatz nach der Haelfte rechnerisch nicht mehr erreichbar.
    expect(forderung(kontext(versprechen("star"), "neu", 0))!.status).toBe("failed");
    const ziel = sollEinsaetze(rollenInfo("star").quote, 10);
    expect(forderung(kontext(versprechen("star"), "neu", ziel))).toBeUndefined();
  });

  it("ohne Versprechen oder bei Rueckweg alt gilt die alte Rang-Regel (Rang 6 bekommt keine Einsaetze-Forderung)", () => {
    expect(forderung(kontext(null))).toBeUndefined();
    expect(forderung(kontext(versprechen("star"), "alt"))).toBeUndefined();
    expect(forderung(kontext(versprechen("star"), null))).toBeUndefined();
  });
});
