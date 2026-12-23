/**
 * SPIELERVERMITTLER IM FENSTER (Chris 19.12.: kein garantierter Verkauf, keine Geister-Transfers).
 * Mit nachgestellten Verkaufs-/Kaufwegen und Kaeufersuche: Preis in der Spanne, Rollback bei gescheitertem Kauf, kein Team = Spieler bleibt.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const kaeufer = new Map<string, Array<{ teamId: string; zb: number }>>();
const kaufErgebnis: Record<string, boolean> = {};
const verkaeufe: Array<{ preis: number | undefined; gebuehr?: number }> = [];
const chancen = new Map<string, { vermittler: number; liste: number; gefragt: boolean }>();

const ausland = new Map<string, Array<{ klubId: string; name: string; preis: number }>>();
const auslandGeht = { wert: true };
const auslandVerkaeufe: Array<{ klubId: string; preis: number }> = [];

vi.mock("@/lib/schatten/auslands-angebote", () => ({
  sucheAuslandsKaeufer: () => ausland,
  verkaufsChancen: () => chancen,
  verkaufeUeberVermittlerInsAusland: (p: { klubId: string; preis: number; activePlayerId: string }) => {
    auslandVerkaeufe.push({ klubId: p.klubId, preis: p.preis });
    if (!auslandGeht.wert) return null;
    speicher.stand = { ...speicher.stand, rosters: speicher.stand.rosters.filter((r: { id: string }) => r.id !== p.activePlayerId) };
    return { erloes: p.preis };
  },
}));
vi.mock("@/lib/ai/kaeufer-gebot", () => ({ vermittlerKaeufer: () => kaeufer }));
vi.mock("@/lib/market/transfermarkt-local-service", () => ({
  executeLocalTransfermarktSell: (p: { saveId: string; activePlayerId: string; vermittlerPreis?: number; vermittlerGebuehr?: number }) => {
    verkaeufe.push({ preis: p.vermittlerPreis, ...(p.vermittlerGebuehr != null ? { gebuehr: p.vermittlerGebuehr } : {}) });
    const save = speicher.stand!;
    speicher.stand = { ...save, rosters: save.rosters.filter((r: { id: string }) => r.id !== p.activePlayerId), teams: save.teams.map((t: { teamId: string; cash: number }) => (t.teamId === "T1" ? { ...t, cash: t.cash + (p.vermittlerPreis ?? 0) } : t)) };
    return { activePlayerRemoved: true, netProceeds: p.vermittlerPreis ?? 0 };
  },
  executeLocalTransfermarktBuy: (p: { teamId: string; playerId: string; purchasePriceOverride?: number }) => {
    if (!kaufErgebnis[p.teamId]) return { activePlayerCreated: false };
    const save = speicher.stand!;
    speicher.stand = { ...save, rosters: [...save.rosters, { id: `neu-${p.teamId}`, playerId: p.playerId, teamId: p.teamId }] };
    return { activePlayerCreated: true };
  },
}));
vi.mock("@/lib/market/spielervermittler", () => ({ vermittlerAngebotFuer: () => ({ preisMin: 10, preisMax: 12, mwFix: 20, faktorMin: 0.55, faktorMax: 0.59, restSaisons: 1 }) }));
// Die Zusage im Postfach hat ihren eigenen Test (vermittler-angebot); hier geht es um den Verkauf im Fenster.
vi.mock("@/lib/market/vermittler-angebot", () => ({ verkauftNurNachZusage: () => false, legeVermittlerAngebote: (gs: unknown) => gs }));
vi.mock("@/lib/market/transfer-window-policy", () => ({ isTransferSellPhaseOpen: () => true }));
vi.mock("@/lib/marketing/marketing-kontext", () => ({ istVerletzt: () => false }));

import { fuehreVermittlerAuftraegeAus, sucheVermittlerAngebote } from "@/lib/market/spielervermittler-markt";

const speicher: { stand: any } = { stand: null };
const persistence = {
  getSaveById: () => ({ saveId: "s", status: "active", gameState: speicher.stand }),
  saveSingleplayerState: (_id: string, gs: unknown) => {
    speicher.stand = gs;
  },
} as never;

function neuerStand() {
  return {
    season: { id: "season-1", currentMatchday: 11 },
    teams: [{ teamId: "T1", name: "Verkäufer", cash: 5 }, { teamId: "K1", name: "Käufer Eins", cash: 50 }, { teamId: "K2", name: "Käufer Zwei", cash: 50 }],
    players: [{ id: "p1", name: "Camille" }],
    rosters: [{ id: "r1", playerId: "p1", teamId: "T1" }],
    logs: [],
    seasonState: { verkaufVormerkungen: [{ id: "v1", teamId: "T1", activePlayerId: "r1", playerId: "p1", seasonId: "season-1", vorgemerktAm: null, marktwertDamals: 20, vermittler: { mwFix: 20, faktorMin: 0.55, faktorMax: 0.59, preisMin: 10, preisMax: 12, quelle: "mensch" } }] },
  };
}

beforeEach(() => {
  speicher.stand = neuerStand();
  kaeufer.clear();
  verkaeufe.length = 0;
  ausland.clear();
  auslandGeht.wert = true;
  auslandVerkaeufe.length = 0;
  chancen.clear();
  for (const k of Object.keys(kaufErgebnis)) delete kaufErgebnis[k];
});

describe("Vermittler im Fenster", () => {
  it("verkauft an ein echtes Team zum Preis in der Spanne (hoechstens das obere Ende)", () => {
    kaeufer.set("p1", [{ teamId: "K1", zb: 30 }]);
    kaufErgebnis.K1 = true;
    const erg = fuehreVermittlerAuftraegeAus({ saveId: "s", persistence });
    expect(erg).toMatchObject([{ ergebnis: "verkauft", kaeuferTeamId: "K1", preis: 12 }]);
    expect(speicher.stand.rosters).toEqual([{ id: "neu-K1", playerId: "p1", teamId: "K1" }]);
    expect(speicher.stand.seasonState.verkaufVormerkungen).toHaveLength(0);
    expect(speicher.stand.logs.at(-1).message).toContain("wechselt von Verkäufer zu Käufer Eins");
  });

  it("der Preis richtet sich nach dem, was der Kaeufer zahlen will, nie unter dem unteren Ende", () => {
    kaeufer.set("p1", [{ teamId: "K1", zb: 11.1 }]);
    kaufErgebnis.K1 = true;
    expect(fuehreVermittlerAuftraegeAus({ saveId: "s", persistence })[0]!.preis).toBe(11.1);
  });

  it("scheitert der Kauf, wird der Verkauf zurueckgenommen und das naechste Team versucht (kein Geisterwechsel)", () => {
    kaeufer.set("p1", [{ teamId: "K1", zb: 20 }, { teamId: "K2", zb: 15 }]);
    kaufErgebnis.K1 = false;
    kaufErgebnis.K2 = true;
    const erg = fuehreVermittlerAuftraegeAus({ saveId: "s", persistence });
    expect(erg[0]).toMatchObject({ ergebnis: "verkauft", kaeuferTeamId: "K2" });
    expect(verkaeufe).toHaveLength(2);
    expect(speicher.stand.teams.find((t: { teamId: string }) => t.teamId === "T1").cash).toBe(5 + 12);
    expect(speicher.stand.rosters).toEqual([{ id: "neu-K2", playerId: "p1", teamId: "K2" }]);
  });

  it("findet sich kein Team, bleibt der Spieler beim Verkaeufer, mit Meldung und ohne Geld", () => {
    const erg = fuehreVermittlerAuftraegeAus({ saveId: "s", persistence });
    expect(erg).toMatchObject([{ ergebnis: "kein_kaeufer" }]);
    expect(speicher.stand.rosters).toEqual([{ id: "r1", playerId: "p1", teamId: "T1" }]);
    expect(speicher.stand.teams.find((t: { teamId: string }) => t.teamId === "T1").cash).toBe(5);
    expect(speicher.stand.logs.at(-1).message).toContain("Kein Team nimmt Camille");
    expect(speicher.stand.seasonState.verkaufVormerkungen).toHaveLength(0);
  });

  it("alle Kaeufer scheitern: Stand wie vorher, kein Pool-Verkauf", () => {
    kaeufer.set("p1", [{ teamId: "K1", zb: 20 }]);
    kaufErgebnis.K1 = false;
    const erg = fuehreVermittlerAuftraegeAus({ saveId: "s", persistence });
    expect(erg[0]!.ergebnis).toBe("kein_kaeufer");
    expect(speicher.stand.rosters).toEqual([{ id: "r1", playerId: "p1", teamId: "T1" }]);
    expect(speicher.stand.teams.find((t: { teamId: string }) => t.teamId === "T1").cash).toBe(5);
  });
});

describe("Vermittler: Angebote sofort statt erst im Fenster (Chris 19.12. 23:17)", () => {
  it("holt die Angebote beim Beauftragen, auch ohne offenes Fenster, beste zuerst, Preis in der Spanne", () => {
    speicher.stand.matchdayState = { matchdayId: "matchday-4" };
    kaeufer.set("p1", [{ teamId: "K1", zb: 30 }, { teamId: "K2", zb: 11.2 }]);
    const neu = sucheVermittlerAngebote(speicher.stand);
    const v = neu.seasonState.verkaufVormerkungen[0].vermittler;
    expect(v.angebote).toEqual([{ teamId: "K1", preis: 12 }, { teamId: "K2", preis: 11.2 }]);
    expect(v.geprueftAm).toBe("matchday-4");
    expect(speicher.stand.rosters).toEqual([{ id: "r1", playerId: "p1", teamId: "T1" }]); // nichts ausgefuehrt, kein Sofortverkauf
  });

  it("ohne Kaeufer: leere Liste, aber geprueft", () => {
    speicher.stand.matchdayState = { matchdayId: "matchday-4" };
    const v = sucheVermittlerAngebote(speicher.stand).seasonState.verkaufVormerkungen[0].vermittler;
    expect(v.angebote).toEqual([]);
    expect(v.geprueftAm).toBe("matchday-4");
  });

  it("ohne Auftrag dieselbe Referenz", () => {
    speicher.stand.seasonState.verkaufVormerkungen = [];
    expect(sucheVermittlerAngebote(speicher.stand)).toBe(speicher.stand);
  });
});

describe("Vermittler und Ausland", () => {
  it("bei gleichem Preis gewinnt unser Team, nur ein hoeheres Gebot aus dem Ausland geht vor", () => {
    ausland.set("p1", [{ klubId: "x1", name: "Aurelien SC", preis: 12 }]);
    kaeufer.set("p1", [{ teamId: "K1", zb: 12 }]);
    kaufErgebnis.K1 = true;
    expect(fuehreVermittlerAuftraegeAus({ saveId: "s", persistence })[0]).toMatchObject({ kaeuferTeamId: "K1" });
    expect(auslandVerkaeufe).toHaveLength(0);

    speicher.stand = neuerStand();
    kaeufer.set("p1", [{ teamId: "K1", zb: 11 }]);
    const erg = fuehreVermittlerAuftraegeAus({ saveId: "s", persistence });
    expect(erg[0]).toMatchObject({ ergebnis: "verkauft", kaeuferTeamId: "x1", preis: 12 });
    expect(speicher.stand.logs.at(-1).message).toContain("zu Aurelien SC");
    expect(speicher.stand.seasonState.verkaufVormerkungen).toHaveLength(0);
  });

  it("scheitert der Auslandsklub, kommt das Team aus unseren Ligen; die Angebote nennen den Klub", () => {
    ausland.set("p1", [{ klubId: "x1", name: "Aurelien SC", preis: 12 }]);
    kaeufer.set("p1", [{ teamId: "K1", zb: 11 }]);
    expect(sucheVermittlerAngebote({ ...speicher.stand, matchdayState: { matchdayId: "md-11" } }).seasonState.verkaufVormerkungen![0]!.vermittler!.angebote).toEqual([
      { teamId: "x1", preis: 12, ausland: "Aurelien SC" },
      { teamId: "K1", preis: 11 },
    ]);
    auslandGeht.wert = false;
    kaufErgebnis.K1 = true;
    expect(fuehreVermittlerAuftraegeAus({ saveId: "s", persistence })[0]).toMatchObject({ kaeuferTeamId: "K1", preis: 11 });
  });
});

describe("Verkaufswege (Stempel `verkaufsWege`)", () => {
  const mitWegen = () => {
    speicher.stand = {
      ...speicher.stand,
      season: { id: "season-1", currentMatchday: 11, matchdayIds: ["md-1", "md-2"] },
      matchdayState: { matchdayId: "md-1" },
      disciplines: [],
      seasonState: {
        ...speicher.stand.seasonState,
        seasonId: "season-1",
        matchdayResults: [],
        normalPreis: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
        verkaufsWege: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", saat: 1 },
      },
    };
  };
  it("ohne Treffer beim Wurf kommt trotz Interessent niemand", () => {
    mitWegen();
    chancen.set("p1", { vermittler: 0, liste: 0, gefragt: false });
    kaeufer.set("p1", [{ teamId: "K1", zb: 30 }]);
    kaufErgebnis.K1 = true;
    expect(fuehreVermittlerAuftraegeAus({ saveId: "s", persistence })[0]?.ergebnis).toBe("kein_kaeufer");
    expect(verkaeufe).toEqual([]);
  });
  it("mit Treffer zieht der Verkauf die Gebuehr ab", () => {
    mitWegen();
    chancen.set("p1", { vermittler: 5, liste: 1, gefragt: false });
    kaeufer.set("p1", [{ teamId: "K1", zb: 30 }]);
    kaufErgebnis.K1 = true;
    const [erg] = fuehreVermittlerAuftraegeAus({ saveId: "s", persistence });
    expect(erg?.ergebnis).toBe("verkauft");
    expect(verkaeufe[0]!.preis).toBeGreaterThanOrEqual(10);
    expect(verkaeufe[0]!.preis).toBeLessThanOrEqual(12);
    expect(verkaeufe[0]!.gebuehr).toBeCloseTo(verkaeufe[0]!.preis! * 0.08, 2);
  });
});
