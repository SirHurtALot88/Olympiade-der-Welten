/**
 * TRANSFERGELD SOFORT (Chris 22.12., Stempel `transferGeldSofort`): mit der Bestaetigung fliesst das Geld, der Spieler wechselt erst im Fenster.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({
  staat: null as null | { gameState: any },
  kaufGeht: true,
  verkaeufe: [] as Array<Record<string, any>>,
  kaeufe: [] as Array<Record<string, any>>,
}));

vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  // Kassenwirkung wie der echte Dienst: beim Verkauf kommt `abloeseSofort` in die Kasse, beim Kauf geht `abloeseRaten.sofort` heraus.
  executeLocalTransfermarktSell: (p: any) => {
    dienst.verkaeufe.push(p);
    const gs = dienst.staat!.gameState;
    const bar = p.abloeseSofort ?? p.vermittlerPreis;
    dienst.staat!.gameState = {
      ...gs,
      teams: gs.teams.map((t: any) => (t.teamId === p.teamId ? { ...t, cash: t.cash + bar } : t)),
      rosters: gs.rosters.filter((r: any) => r.id !== p.activePlayerId),
      transferHistory: [{ id: `history-idem-${p.idempotencyKey}`, transferType: "sell", seasonId: gs.season.id, fromTeamId: p.teamId, playerId: "p1", fee: p.vermittlerPreis, netCashImpact: bar, abloeseSofort: p.abloeseSofort }, ...gs.transferHistory],
    };
    return { activePlayerRemoved: true, netProceeds: bar };
  },
  executeLocalTransfermarktBuy: (p: any) => {
    dienst.kaeufe.push(p);
    if (!dienst.kaufGeht) return { activePlayerCreated: false, blockingReasons: ["insufficient_cash"] };
    const gs = dienst.staat!.gameState;
    const bar = p.abloeseRaten?.sofort ?? p.purchasePriceOverride;
    dienst.staat!.gameState = {
      ...gs,
      teams: gs.teams.map((t: any) => (t.teamId === p.teamId ? { ...t, cash: t.cash - bar } : t)),
      rosters: [...gs.rosters, { id: `neu-${p.playerId}`, playerId: p.playerId, teamId: p.teamId, contractLength: 3, salary: 1 }],
      transferHistory: [{ id: `history-idem-${p.idempotencyKey}`, transferType: "buy", seasonId: gs.season.id, toTeamId: p.teamId, playerId: p.playerId, fee: p.purchasePriceOverride, abloeseSofort: p.abloeseRaten?.sofort }, ...gs.transferHistory],
    };
    return { activePlayerCreated: true, purchasePrice: p.purchasePriceOverride };
  },
}));

import { ratenBelegung, ratenErloeseDerSaison, ratenGebuchtInSaison } from "@/lib/finance/abloese-raten";
import { verrechneVorab, vorabOffen } from "@/lib/finance/transfer-geld-vorab";
import { angebotReserviert } from "@/lib/market/angebot-lesen";
import { fuehreAngeboteAus, legeAngebotAn, nimmAngebotZurueck } from "@/lib/market/angebot-vorgang";
import { zusagenReserviert } from "@/lib/market/kauf-zusage";
import { gleicheTransferGeldAb } from "@/lib/market/transfer-geld-sofort";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = () => ({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });

function stand(opt: { aktuell?: number; angebote?: any[]; cashK?: number; alt?: boolean; bestaetigung?: boolean } = {}): any {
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
      transferMitte: stempel(),
      transferWechsel: stempel(),
      transferImmer: stempel(),
      angebotVorgang: stempel(),
      abloeseRaten: stempel(),
      ...(opt.alt ? {} : { transferGeldSofort: stempel() }),
      ...(opt.bestaetigung ? { abschlussBestaetigung: stempel() } : {}),
      kaufVormerkungen: [],
      angebote: opt.angebote ?? [angebot("a1", "M1", 40)],
    },
    rosters: [
      { id: "r-p1", playerId: "p1", teamId: "V1", contractLength: 3, salary: 2 },
      { id: "r-p2", playerId: "p2", teamId: "V1", contractLength: 2, salary: 2 },
    ],
    teams: [team("M1", 100, true), team("K1", opt.cashK ?? 100, false), team("V1", 10, true)],
    players: ["p1", "p2"].map((id) => ({ id, name: id, marketValue: 30 })),
    teamIdentities: [],
    transferHistory: [],
    logs: [],
  };
}

function angebot(id: string, kaeufer: string, betrag: number, extra: Record<string, unknown> = {}) {
  return { id, seasonId: "season-2", anbieterart: "mensch", kaeuferTeamId: kaeufer, verkaeuferTeamId: "V1", playerId: "p1", activePlayerId: "r-p1", betrag, gestelltAm: MD[2], status: "angenommen", reserviert: betrag, ...extra };
}

const kasse = (gs: any, teamId: string) => gs.teams.find((t: any) => t.teamId === teamId).cash;
const angebote = (gs: any) => gs.seasonState.angebote as any[];

beforeEach(() => {
  dienst.kaufGeht = true;
  dienst.verkaeufe.length = 0;
  dienst.kaeufe.length = 0;
});

function fensterVon(gs: any) {
  // Spieltag 10 ist gebucht: das Fenster zur Saisonmitte ist offen.
  const offen = {
    ...gs,
    season: { ...gs.season, currentMatchday: 11 },
    matchdayState: { matchdayId: MD[10], status: "planning" },
    seasonState: { ...gs.seasonState, matchdayResults: MD.slice(0, 10).map((matchdayId) => ({ seasonId: "season-2", matchdayId })) },
  };
  dienst.staat = { gameState: offen };
  const persistence = {
    getSaveById: () => ({ saveId: "s", status: "active", gameState: dienst.staat!.gameState }),
    saveSingleplayerState: (_id: string, neu: any) => {
      dienst.staat!.gameState = neu;
    },
  } as never;
  const ergebnisse = fuehreAngeboteAus({ saveId: "s", persistence });
  return { ergebnisse, nachher: gleicheTransferGeldAb(dienst.staat!.gameState) };
}

describe("Geld bei der Einigung", () => {
  it("ohne Raten fliesst der ganze Preis sofort, genau einmal; der Spieler bleibt beim Verkaeufer", () => {
    const nach = gleicheTransferGeldAb(stand());
    expect([kasse(nach, "M1"), kasse(nach, "V1")]).toEqual([60, 50]);
    expect(nach.rosters.find((r: any) => r.playerId === "p1")!.teamId).toBe("V1");
    expect(vorabOffen(nach, "angebot", "a1")).toBe(40);
    // Gezahltes ist nicht mehr reserviert, und ein zweiter Abgleich bucht nichts.
    expect(angebotReserviert(nach, "M1")).toBe(0);
    expect(gleicheTransferGeldAb(nach)).toBe(nach);
  });

  it("mit Raten fliesst der Sofortbetrag, ist er 0, die erste Rate", () => {
    const mitSofort = gleicheTransferGeldAb(stand({ angebote: [angebot("a1", "M1", 40, { raten: 2, sofort: 10 })] }));
    expect([kasse(mitSofort, "M1"), kasse(mitSofort, "V1")]).toEqual([90, 20]);
    const nurRaten = gleicheTransferGeldAb(stand({ angebote: [angebot("a1", "M1", 40, { raten: 4, sofort: 0 })] }));
    expect([kasse(nurRaten, "M1"), kasse(nurRaten, "V1")]).toEqual([90, 20]);
  });

  it("alte Spielstaende bleiben beim alten Weg", () => {
    const vorher = stand({ alt: true });
    expect(gleicheTransferGeldAb(vorher)).toBe(vorher);
  });

  it("fliesst erst mit der Bestaetigung", () => {
    const offen = stand({ bestaetigung: true });
    expect(gleicheTransferGeldAb(offen)).toBe(offen);
    const bestaetigt = stand({ bestaetigung: true, angebote: [angebot("a1", "M1", 40, { bestaetigtVon: ["M1"] })] });
    expect(kasse(gleicheTransferGeldAb(bestaetigt), "V1")).toBe(50);
  });

  it("ohne Kasse beim Kaeufer fliesst nichts", () => {
    const vorher = stand({ cashK: 5, angebote: [angebot("a1", "K1", 40)] });
    expect(gleicheTransferGeldAb(vorher)).toBe(vorher);
  });

  it("wer bezahlt ist, ist vergeben: andere Gebote enden, neue und Zuruecknehmen gehen nicht", () => {
    const nach = gleicheTransferGeldAb(stand({ angebote: [angebot("a1", "K1", 30, { anbieterart: "ki" }), angebot("a2", "M1", 40)] }));
    // Das bessere Gebot gewinnt.
    expect([kasse(nach, "M1"), kasse(nach, "K1")]).toEqual([60, 100]);
    expect(angebote(nach).find((a) => a.id === "a1")).toMatchObject({ status: "abgelehnt", grund: "schon_verkauft", reserviert: 0 });
    expect(legeAngebotAn(nach, { kaeuferTeamId: "K1", playerId: "p1", betrag: 50, anbieterart: "ki" })).toMatchObject({ ok: false, grund: "schon_verkauft" });
    expect(nimmAngebotZurueck(nach, "M1", "a2")).toMatchObject({ ok: false });
  });
});

describe("geplatzter Wechsel", () => {
  it("zahlt zurueck, beide Zeilen bleiben, Budget und GuV gleichen sich aus", () => {
    const bezahlt = gleicheTransferGeldAb(stand());
    // Der Spieler ist beim Verkaeufer weg (z. B. Vertrag aufgeloest).
    const zurueck = gleicheTransferGeldAb({ ...bezahlt, rosters: bezahlt.rosters.filter((r: any) => r.playerId !== "p1") });
    expect([kasse(zurueck, "M1"), kasse(zurueck, "V1")]).toEqual([100, 10]);
    expect(zurueck.seasonState.abloeseRatenPlaene).toHaveLength(2);
    expect(ratenBelegung(zurueck, "M1").gebuchtDieseSaison).toBe(0);
    expect(ratenErloeseDerSaison(zurueck, "V1")).toBe(0);
    expect(ratenErloeseDerSaison(zurueck, "M1")).toBe(0);
    expect(ratenGebuchtInSaison(zurueck, "M1", "season-2")).toEqual({ ausgabe: 0, erloes: 0 });
    expect(ratenGebuchtInSaison(zurueck, "V1", "season-2")).toEqual({ ausgabe: 0, erloes: 0 });
    // Kein zweites Zahlen desselben Vorgangs.
    expect(gleicheTransferGeldAb(zurueck)).toBe(zurueck);
  });
});

describe("Wechsel im Fenster", () => {
  const fenster = fensterVon;

  it("bucht nur noch den Rest: keine zweite Zahlung, keine zweite Einnahme", () => {
    const { ergebnisse, nachher } = fenster(gleicheTransferGeldAb(stand()));
    expect(ergebnisse).toEqual([{ angebotId: "a1", ergebnis: "ausgefuehrt", preis: 40 }]);
    expect(dienst.verkaeufe[0]!.abloeseSofort).toBe(0);
    expect(dienst.kaeufe[0]!.abloeseRaten).toEqual({ sofort: 0, saisonAnteil: 0 });
    expect([kasse(nachher, "M1"), kasse(nachher, "V1")]).toEqual([60, 50]);
    expect(nachher.rosters.find((r: any) => r.playerId === "p1")!.teamId).toBe("M1");
    expect(nachher.transferHistory.map((h: any) => h.vorabBezahlt)).toEqual([40, 40]);
    expect(nachher.seasonState.abloeseRatenPlaene!.map((p: any) => p.vorab.status)).toEqual(["verrechnet"]);
  });

  it("mit Raten ohne Sofortbetrag wird die erste Rate nicht noch einmal faellig", () => {
    const { nachher } = fenster(gleicheTransferGeldAb(stand({ angebote: [angebot("a1", "M1", 40, { raten: 4, sofort: 0 })] })));
    const plaene = nachher.seasonState.abloeseRatenPlaene!;
    const offen = plaene.flatMap((p: any) => p.raten).filter((r: any) => !r.gebucht);
    expect(offen.reduce((s: number, r: any) => s + r.betrag, 0)).toBe(30);
    expect([kasse(nachher, "M1"), kasse(nachher, "V1")]).toEqual([90, 20]);
  });

  it("scheitert der Kauf im Fenster, geht das Geld zurueck", () => {
    const bezahlt = gleicheTransferGeldAb(stand());
    dienst.kaufGeht = false;
    const { ergebnisse, nachher } = fenster(bezahlt);
    expect(ergebnisse[0]).toMatchObject({ ergebnis: "gescheitert" });
    expect([kasse(nachher, "M1"), kasse(nachher, "V1")]).toEqual([100, 10]);
    expect(nachher.rosters.find((r: any) => r.playerId === "p1")!.teamId).toBe("V1");
  });
});

describe("fester Deal: bei der Einigung geprueft und reserviert", () => {
  const voll = (gs: any) => ({
    ...gs,
    rosters: [...gs.rosters, ...Array.from({ length: 20 }, (_, i) => ({ id: `r-m${i}`, playerId: `m${i}`, teamId: "M1", contractLength: 2, salary: 1 }))],
  });

  it("voller Kader beim Kaeufer: es fliesst noch nichts", () => {
    const vorher = voll(stand());
    expect(gleicheTransferGeldAb(vorher)).toBe(vorher);
  });

  it("Tausch bei vollem Kader: kein Vorab-Geld, sonst kaeme der Spieler auch ohne den Abgang (Generalprobe 23.12.: 19 Spieler)", () => {
    const vorher = voll(stand({ angebote: [angebot("a1", "M1", 40, { tauschAbgangPlayerId: "m0" })] }));
    expect(gleicheTransferGeldAb(vorher)).toBe(vorher);
  });

  it("Tausch mit freiem Platz haelt ihn bis zum Wechsel fest", () => {
    const nach = gleicheTransferGeldAb(stand({ angebote: [angebot("a1", "M1", 40, { tauschAbgangPlayerId: "gibt-es-nicht" })] }));
    expect(zusagenReserviert(nach, "M1").kader).toBe(1);
  });

  it("Kaderplatz, Gehalt und Restablöse sind bis zum Wechsel festgehalten", () => {
    const einig = { phase: "einig", einig: { gehalt: 3, laufzeit: 2 } };
    const nach = gleicheTransferGeldAb(stand({ angebote: [angebot("a1", "M1", 40, { spieler: einig })] }));
    expect(zusagenReserviert(nach, "M1")).toMatchObject({ kader: 1, gehalt: 3 });
    // Fuer den eigenen Vollzug zaehlt die Reservierung nicht gegen sich selbst.
    expect(zusagenReserviert(nach, "M1", "p1").kader).toBe(0);
  });

  it("die Ausfuehrung im Fenster traegt die Vereinbarung mit, Kasse und Vorstand werden nicht neu gefragt", () => {
    fensterVon(gleicheTransferGeldAb(stand()));
    expect(dienst.verkaeufe[0]!.vorabVollzug).toBe(true);
    expect(dienst.kaeufe[0]!.vereinbart).toBe(true);
  });

  it("scheitert nur der Tauschverkauf des Kaeufers, laeuft der bezahlte Wechsel trotzdem", () => {
    const tausch = [angebot("a1", "M1", 40, { tauschAbgangPlayerId: "gibt-es-nicht" })];
    expect(fensterVon(gleicheTransferGeldAb(stand({ angebote: tausch }))).ergebnisse).toEqual([{ angebotId: "a1", ergebnis: "ausgefuehrt", preis: 40 }]);
    expect(fensterVon(stand({ alt: true, angebote: tausch })).ergebnisse[0]).toMatchObject({ ergebnis: "gescheitert" });
  });

  it("laeuft der Vertrag vor dem Saisonwechsel-Fenster aus, gibt es kein Vorab-Geld", () => {
    const spaet = (laufzeit: number) => {
      const gs = stand({ aktuell: 12 });
      return { ...gs, rosters: gs.rosters.map((r: any) => (r.playerId === "p1" ? { ...r, contractLength: laufzeit } : r)) };
    };
    const ausgelaufen = spaet(1);
    expect(gleicheTransferGeldAb(ausgelaufen)).toBe(ausgelaufen);
    expect(kasse(gleicheTransferGeldAb(spaet(2)), "V1")).toBe(50);
  });
});

describe("Vermittlergebuehr (Verkaufswege, 8 %)", () => {
  const vermittelt = () => {
    const gs = stand({ angebote: [angebot("a1", "M1", 40, { vermittler: true })] });
    return { ...gs, seasonState: { ...gs.seasonState, verkaufsWege: stempel(), normalPreis: stempel() } };
  };

  it("der Kaeufer zahlt voll, beim Verkaeufer kommt sofort der Betrag ohne Gebuehr an", () => {
    const nach = gleicheTransferGeldAb(vermittelt());
    expect([kasse(nach, "M1"), kasse(nach, "V1")]).toEqual([60, 46.8]);
    expect(ratenErloeseDerSaison(nach, "V1")).toBe(36.8);
  });

  it("beim Wechsel wird sie nicht noch einmal abgezogen und steht im Verlauf", () => {
    const { nachher } = fensterVon(gleicheTransferGeldAb(vermittelt()));
    expect(dienst.verkaeufe[0]!.vermittlerGebuehr).toBeUndefined();
    expect([kasse(nachher, "M1"), kasse(nachher, "V1")]).toEqual([60, 46.8]);
    expect(nachher.transferHistory.find((h: any) => h.transferType === "sell").vermittlerGebuehr).toBe(3.2);
  });

  it("geplatzt geht genau das zurueck, was geflossen ist", () => {
    const bezahlt = gleicheTransferGeldAb(vermittelt());
    const zurueck = gleicheTransferGeldAb({ ...bezahlt, rosters: bezahlt.rosters.filter((r: any) => r.playerId !== "p1") });
    expect([kasse(zurueck, "M1"), kasse(zurueck, "V1")]).toEqual([100, 10]);
    expect(ratenErloeseDerSaison(zurueck, "V1")).toBe(0);
  });
});

describe("verrechneVorab", () => {
  it("zieht zuerst vom Sofortbetrag ab, dann von den Raten", () => {
    const zerlegung = { sofort: 10, raten: [{ saison: 2, betrag: 15 }, { saison: 3, betrag: 15 }] };
    expect(verrechneVorab(zerlegung, 25, 10)).toEqual({ sofort: 0, raten: zerlegung.raten, saisonAnteil: 15 });
    expect(verrechneVorab(zerlegung, 25, 20)).toEqual({ sofort: 0, raten: [{ saison: 2, betrag: 5 }, { saison: 3, betrag: 15 }], saisonAnteil: 5 });
  });
});
