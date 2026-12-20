import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { bucheKauf, schattenHandelsrunde } from "@/lib/schatten/auslands-kern";
import { kontobuchAktiv, kontobuchAuswerten, KONTO_ARTEN, mitKontobuch, neuesKontobuch } from "@/lib/schatten/kontobuch";
import { kontobuchUns } from "@/lib/schatten/kontobuch-uns";
import { erzeugeSchattenWelt, schattenJahresabschluss, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

/**
 * KONTOBUCH (Scheibe W0, 20.12.2026): reine Messung. Jede Kassenänderung der Auslandsklubs hat eine Buchung, Ablösen heben sich auf, und das Kontobuch
 * verändert den Spielablauf nicht. Dazu die Sicht auf unsere Teams (Kasse = Startkasse + Zeilen) mit der Aufteilung der Transfers nach Gegenseite.
 */
function pool(n = 2400): SpielerMw[] {
  const r = zufall(7);
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, mw: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
}
const UNSER_BESTES6 = 300;
const ALLE = pool();
const MW = new Map(ALLE.map((s) => [s.id, s.mw] as const));
const mwVon = (id: string) => MW.get(id);

function jahr(welt: SchattenWeltDaten, saison: number) {
  const belegt = new Set(welt.teams.flatMap((t) => t.spieler.map((v) => v.p)));
  const abschluss = schattenJahresabschluss({
    welt,
    stamm: SCHATTEN_STAMM,
    mwVon,
    freiePool: ALLE.filter((s) => !belegt.has(s.id)),
    besetzt: new Set(),
    unserBestes6: UNSER_BESTES6,
    faktor: 1,
    saison,
    seed: "w",
  });
  return schattenHandelsrunde({ welt: abschluss.welt, stamm: SCHATTEN_STAMM, mwVon, unserBestes6: UNSER_BESTES6, saison, kennung: `${saison}:ende`, seed: "w" }).welt;
}

describe("Kontobuch der Auslands-Welt", () => {
  it("jede Kassenänderung ist gebucht und die Ablösen heben sich auf, sechs Saisons lang", () => {
    const buch0 = neuesKontobuch();
    let welt = mitKontobuch(buch0, () => erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: ALLE, unserBestes6: UNSER_BESTES6, saison: 1, seed: "w" }));
    const start = kontobuchAuswerten({ vorher: null, nachher: welt, buch: buch0 });
    expect(start.verstoesse).toEqual([]);
    expect(start.quellen).toBeCloseTo(welt.teams.reduce((a, t) => a + t.kasse, 0), 0);
    for (let saison = 2; saison <= 7; saison += 1) {
      const vorher = welt;
      const buch = neuesKontobuch();
      welt = mitKontobuch(buch, () => jahr(vorher, saison));
      const a = kontobuchAuswerten({ vorher, nachher: welt, buch });
      expect(a.verstoesse, `Saison ${saison}`).toEqual([]);
      expect(a.auszuege).toHaveLength(160);
      expect(a.einnahmen).toBeGreaterThan(0);
      // Umlauf: Ablösen unter den Klubs heben sich auf (ohne Grenze zu uns).
      expect(Math.abs(a.umlaufWelt - a.grenzeNetto)).toBeLessThan(0.5);
      // Die Kasse der Welt ändert sich genau um Quellen + Senken + Umlauf (bis auf Rundung).
      expect(a.kasseNach - a.kasseVor).toBeCloseTo(a.quellen + a.senken + a.umlaufWelt, 0);
    }
  });

  it("die Aufzeichnung ändert nichts: dieselbe Welt mit und ohne Kontobuch", () => {
    const eins = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: ALLE, unserBestes6: UNSER_BESTES6, saison: 1, seed: "d" });
    const zwei = mitKontobuch(neuesKontobuch(), () => erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: ALLE, unserBestes6: UNSER_BESTES6, saison: 1, seed: "d" }));
    expect(JSON.stringify(zwei)).toBe(JSON.stringify(eins));
    const ohne = jahr(eins, 2);
    const mit = mitKontobuch(neuesKontobuch(), () => jahr(eins, 2));
    expect(JSON.stringify(mit)).toBe(JSON.stringify(ohne));
    expect(kontobuchAktiv()).toBe(false);
  });

  it("benennt das Geld aus dem Nichts (Verkauf an den Pool) und stellt Quellen und Senken gegenüber", () => {
    let welt = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: ALLE, unserBestes6: UNSER_BESTES6, saison: 1, seed: "l" });
    const buch = neuesKontobuch();
    const vorher = welt;
    welt = mitKontobuch(buch, () => jahr(vorher, 2));
    const a = kontobuchAuswerten({ vorher, nachher: welt, buch });
    for (const art of Object.keys(a.loecher) as Array<keyof typeof a.loecher>) expect(KONTO_ARTEN[art!].loch).toBe(true);
    expect(a.loecherSumme).toBeGreaterThanOrEqual(0);
    expect(a.quellen + a.senken).toBeCloseTo(a.kasseNach - a.kasseVor - a.umlaufWelt, 0);
  });

  it("der Wächter schlägt an, wenn Geld ohne Buchung entsteht oder verschwindet", () => {
    const vorher = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: ALLE, unserBestes6: UNSER_BESTES6, saison: 1, seed: "w" });
    const buch = neuesKontobuch();
    const nachher = mitKontobuch(buch, () => jahr(vorher, 2));
    expect(kontobuchAuswerten({ vorher, nachher, buch }).verstoesse).toEqual([]);
    const gefaelscht: SchattenWeltDaten = { ...nachher, teams: nachher.teams.map((t, i) => (i === 3 ? { ...t, kasse: t.kasse + 25 } : i === 9 ? { ...t, kasse: t.kasse - 7 } : t)) };
    const a = kontobuchAuswerten({ vorher, nachher: gefaelscht, buch });
    expect(a.verstoesse).toHaveLength(2);
    expect(a.verstoesse[0]).toContain("Geld aus dem Nichts");
    expect(a.verstoesse[1]).toContain("Geld verschwunden");
  });

  it("ein einseitiger Umlauf (Ablöse ohne Gegenbuchung) wird gemeldet, die Grenze zu uns nicht", () => {
    const welt = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: ALLE, unserBestes6: UNSER_BESTES6, saison: 1, seed: "u" });
    const team = welt.teams[0]!;
    const spieler = ALLE.find((s) => !welt.teams.some((t) => t.spieler.some((v) => v.p === s.id)))!;
    const buch = neuesKontobuch();
    const gebucht = mitKontobuch(buch, () =>
      bucheKauf({ team, spielerId: spieler.id, mw: spieler.mw, preis: 20, ersetzt: null, vertragsEnde: 3, mwVon, konto: { gegenpartei: "uns:team-x", gruppe: "angebot:1" } }),
    );
    const nachher: SchattenWeltDaten = { ...welt, teams: welt.teams.map((t) => (t.id === team.id ? gebucht.team : t)) };
    const gut = kontobuchAuswerten({ vorher: { ...welt }, nachher, buch: { saison: 0, buchungen: buch.buchungen } });
    // Die Startkasse fehlt im Buch (vorher = welt), also nur die Ablöse: Grenze −20, sonst nichts.
    expect(gut.grenzeNetto).toBeCloseTo(-20, 5);
    expect(gut.verstoesse).toEqual([]);
    const einseitig = { saison: 0, buchungen: [{ saison: 0, klub: team.id, art: "abloese_gezahlt" as const, betrag: -20, gegenpartei: "AUR-1-02", gruppe: "x:1" }] };
    const b = kontobuchAuswerten({ vorher: welt, nachher: { ...welt, teams: welt.teams.map((t) => (t.id === team.id ? { ...t, kasse: t.kasse - 20 } : t)) }, buch: einseitig });
    expect(b.verstoesse.join("\n")).toContain("heben sich nicht auf");
  });
});

describe("Kontobuch unserer Teams", () => {
  function neuesSpiel(): GameState {
    const gs = createFreshSeasonOneGameState();
    const aufschlag: Record<string, number> = {};
    gs.teams.forEach((t, i) => (aufschlag[t.teamId] = 20 + 2 * (gs.teams.length - 1 - i)));
    return {
      ...gs,
      season: { ...gs.season, id: "season-2" } as GameState["season"],
      teams: gs.teams.map((t) => ({ ...t, cash: t.budget + aufschlag[t.teamId]! })),
      seasonState: { ...gs.seasonState, startbudgetStaffel: { regel: "neu", aufschlag, kaderStartkasse: 0 } },
    };
  }
  const eintrag = (o: Record<string, unknown>) =>
    ({ playerId: "p-x", playerName: "X", seasonId: "season-2", matchdayId: "matchday-9", phase: "saison", salary: 5, marketValue: 20, remainingContractLength: 2, happenedAt: "2026-02-01T00:00:00.000Z", ...o }) as never;

  it("ein frisches Spiel geht auf und hat keine Löcher", () => {
    const k = kontobuchUns(neuesSpiel());
    expect(k.verstoesse).toEqual([]);
    expect(k.loecherSumme).toBe(0);
    expect(k.teams.every((t) => t.abweichung !== null && Math.abs(t.abweichung) < 0.15)).toBe(true);
  });

  it("teilt Transfers nach der Gegenseite auf und benennt Löcher und Restgehalt", () => {
    const gs0 = neuesSpiel();
    const [A, B, C] = [gs0.teams[0]!.teamId, gs0.teams[1]!.teamId, gs0.teams[2]!.teamId];
    const gs: GameState = {
      ...gs0,
      teams: gs0.teams.map((t) => (t.teamId === A ? { ...t, cash: t.cash - 10 + 7 } : t.teamId === B ? { ...t, cash: t.cash + 8 + 12 + 30 } : t.teamId === C ? { ...t, cash: t.cash - 8 } : t)),
      transferHistory: [
        // A kauft vom freien Markt (−10, Geld an niemanden), A verkauft an den Markt (+7, Geld von niemandem).
        eintrag({ id: "t1", transferType: "buy", fee: 10, toTeamId: A, fromTeamId: null }),
        eintrag({ id: "t2", transferType: "sell", fee: 7, netCashImpact: 7, fromTeamId: A, toTeamId: null }),
        // B verkauft an C (C zahlt 10, B bekommt 8 nach 2 Restgehalt): Umlauf.
        eintrag({ id: "t3", transferType: "buy", fee: 8, toTeamId: C, fromTeamId: B }),
        eintrag({ id: "t4", transferType: "sell", fee: 10, buyoutCost: 2, netCashImpact: 8, fromTeamId: B, toTeamId: C }),
        // B verkauft ins Ausland (Betrag 40, Restgehalt 10, bleibt 30).
        eintrag({ id: "t5", transferType: "sell", fee: 40, buyoutCost: 10, netCashImpact: 30, fromTeamId: B, toTeamId: null, source: "auslandsangebot" }),
        // Vertragsende: B bekommt 12, Geld von niemandem.
        eintrag({ id: "t6", transferType: "contract_exit", fee: 12, netCashImpact: 12, fromTeamId: B, toTeamId: null }),
      ],
    };
    const k = kontobuchUns(gs);
    expect(k.verstoesse).toEqual([]);
    expect(k.jeArt.kauf_markt).toBeCloseTo(-10, 2);
    expect(k.jeArt.verkauf_markt).toBeCloseTo(7, 2);
    expect(k.jeArt.kauf_intern).toBeCloseTo(-8, 2);
    expect(k.jeArt.verkauf_intern).toBeCloseTo(8, 2);
    expect(k.jeArt.verkauf_ausland).toBeCloseTo(30, 2);
    expect(k.grenzeNetto).toBeCloseTo(30, 2);
    expect(k.jeArt.vertragsende).toBeCloseTo(12, 2);
    expect(k.loecherSumme).toBeCloseTo(7 + 12, 2);
    expect(k.restgehalt).toBeCloseTo(12, 2);
    expect(k.warnungen.join("\n")).toContain("Geld aus dem Nichts bei uns");
    expect(k.warnungen.join("\n")).toContain("Restgehalt");
  });

  it("der Wächter findet eine Kasse ohne Buchung", () => {
    const gs0 = neuesSpiel();
    const gs: GameState = { ...gs0, teams: gs0.teams.map((t, i) => (i === 4 ? { ...t, cash: t.cash + 5 } : t)) };
    const k = kontobuchUns(gs);
    expect(k.verstoesse).toHaveLength(1);
    expect(k.verstoesse[0]).toContain(gs0.teams[4]!.teamId);
    expect(k.verstoesse[0]).toContain("Geld aus dem Nichts");
  });
});
