import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { baueTransferBilanzSpielstand } from "./helpers/transfer-bilanz-spielstand";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import type { GameState, TransferBilanzRecord } from "@/lib/data/olyDataTypes";
import {
  bucheTransferBilanzNachSpieltag,
  friereTransferErwartungenEin,
  rechneTransferBilanzen,
  stufeFuerBilanzwert,
  TRANSFER_BILANZ_GEWICHTE,
  transferBilanzAnlassFuer,
} from "@/lib/board/transfer-bilanz";
import {
  neuesteTransferBilanz,
  transferBilanzFuerAnlass,
  transferBilanzGebucht,
  transferBilanzZielEntwurf,
  TRANSFER_BILANZ_HALBZEIT_SUMME,
  TRANSFER_BILANZ_SAISON_SUMME,
} from "@/lib/board/transfer-bilanz-ziel";
import { meldungTexte } from "@/lib/board/transfer-bilanz-texte";
import { createDefaultTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { buildGameInboxItems } from "@/lib/foundation/game-inbox-service";
import { buildTeamSeasonObjectiveSettlement } from "@/lib/board/team-season-objectives-service";

const ENV = ["OLY_TRANSFER_BILANZ", "NEXT_PUBLIC_OLY_TRANSFER_BILANZ"] as const;
const gemerkt: Record<string, string | undefined> = {};

const baue = baueTransferBilanzSpielstand;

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

describe("Transfer-Bilanz: Stufen und Gewichte", () => {
  it("fuenf Stufen an den Grenzen, kein Urteil ohne Wert", () => {
    expect(stufeFuerBilanzwert(70)).toBe(5);
    expect(stufeFuerBilanzwert(69.9)).toBe(4);
    expect(stufeFuerBilanzwert(58)).toBe(4);
    expect(stufeFuerBilanzwert(57.9)).toBe(3);
    expect(stufeFuerBilanzwert(45)).toBe(3);
    expect(stufeFuerBilanzwert(44.9)).toBe(2);
    expect(stufeFuerBilanzwert(30)).toBe(2);
    expect(stufeFuerBilanzwert(29.9)).toBe(1);
    expect(stufeFuerBilanzwert(null)).toBe(0);
  });

  it("Gewichte je Charakter wie von Chris freigegeben und je 100 %", () => {
    expect(TRANSFER_BILANZ_GEWICHTE.antreiber).toEqual({ leistung: 55, preis: 15, wert: 10, einsatz: 20 });
    expect(TRANSFER_BILANZ_GEWICHTE.kaufmann).toEqual({ leistung: 40, preis: 25, wert: 20, einsatz: 15 });
    expect(TRANSFER_BILANZ_GEWICHTE.kassenwart).toEqual({ leistung: 30, preis: 30, wert: 30, einsatz: 10 });
    for (const g of Object.values(TRANSFER_BILANZ_GEWICHTE)) expect(g.leistung + g.preis + g.wert + g.einsatz).toBe(100);
  });

  it("Wirkung: Saison-Summe hoechstens ±0,30, Halbzeit hoechstens ±0,15", () => {
    for (const w of Object.values(TRANSFER_BILANZ_SAISON_SUMME)) expect(Math.abs(w)).toBeLessThanOrEqual(0.3);
    for (const w of Object.values(TRANSFER_BILANZ_HALBZEIT_SUMME)) expect(Math.abs(w)).toBeLessThanOrEqual(0.15);
    expect(TRANSFER_BILANZ_SAISON_SUMME[5]).toBe(0.3);
    expect(TRANSFER_BILANZ_SAISON_SUMME[1]).toBe(-0.3);
  });

  it("Spieltag 10 ist die Halbzeit, Spieltag 20 das Ende, sonst nichts", () => {
    const { gs, tage } = baue();
    expect(transferBilanzAnlassFuer(gs, tage[9]!)).toBe("halbzeit");
    expect(transferBilanzAnlassFuer(gs, tage[19]!)).toBe("ende");
    expect(transferBilanzAnlassFuer(gs, tage[4]!)).toBeNull();
    expect(transferBilanzAnlassFuer(gs, "irgendwas")).toBeNull();
  });
});

describe("Transfer-Bilanz: Rechnung", () => {
  it("Einsaetze und PP kommen aus dem Ledger (gezeigt = gebucht); unter 3 Einsaetzen kein Urteil", () => {
    const { gs, tage, team } = baue();
    const [b] = rechneTransferBilanzen(gs, { anlass: "halbzeit", matchdayId: tage[9]!, now: "t" }, new Set([team.teamId]));
    expect(b!.zeilen).toHaveLength(4);
    const ledger = buildSeasonPointsLedger(gs);
    for (const z of b!.zeilen) {
      const eigene = ledger.pointEntries.filter((e) => e.teamId === team.teamId && e.playerId === z.playerId);
      expect(z.einsaetze).toBe(eigene.length);
      expect(z.pp).toBeCloseTo(eigene.reduce((s, e) => s + e.points, 0), 1);
    }
    const nurZwei = b!.zeilen.find((z) => z.einsaetze === 2)!;
    expect(nurZwei.stufe).toBe(0);
    expect(nurZwei.bilanzwert).toBeNull();
    const viel = b!.zeilen.find((z) => z.einsaetze === 10)!;
    const wenig = b!.zeilen.find((z) => z.einsaetze === 3)!;
    expect(viel.einsatz!).toBeGreaterThan(wenig.einsatz!);
    expect(b!.gesamt.bewertet).toBe(3);
  });

  it("Charakter bestimmt die Gewichte (gleicher Kauf, anderer Bilanzwert)", () => {
    const { gs, tage, team } = baue();
    const mitIdentitaet = (finances: number, ambition: number) => ({
      ...gs,
      teamIdentities: gs.teamIdentities.map((i) => (i.teamId === team.teamId ? { ...i, finances, ambition } : i)),
    });
    const wert = (g: GameState) => rechneTransferBilanzen(g, { anlass: "halbzeit", matchdayId: tage[9]!, now: "t" }, new Set([team.teamId]))[0]!;
    const antreiber = wert(mitIdentitaet(2, 9));
    const kassenwart = wert(mitIdentitaet(9, 3));
    expect(antreiber.charakter).toBe("antreiber");
    expect(kassenwart.charakter).toBe("kassenwart");
    expect(antreiber.gewichte).toEqual(TRANSFER_BILANZ_GEWICHTE.antreiber);
    expect(kassenwart.gewichte).toEqual(TRANSFER_BILANZ_GEWICHTE.kassenwart);
    const a = antreiber.zeilen.find((z) => z.einsaetze === 7)!;
    const k = kassenwart.zeilen.find((z) => z.playerId === a.playerId)!;
    expect(a.bilanzwert).not.toBe(k.bilanzwert);
  });

  it("der Rang gilt ueber alle Teams, auch wenn nur ein Team ausgegeben wird", () => {
    const { gs, tage, team } = baue();
    const alle = rechneTransferBilanzen(gs, { anlass: "halbzeit", matchdayId: tage[9]!, now: "t" });
    const eins = rechneTransferBilanzen(gs, { anlass: "halbzeit", matchdayId: tage[9]!, now: "t" }, new Set([team.teamId]));
    expect(eins).toHaveLength(1);
    expect(eins[0]!.rang).toEqual(alle.find((r) => r.teamId === team.teamId)!.rang);
    expect(alle).toHaveLength(gs.teams.length);
  });

  it("verkaufter Neuzugang bleibt mit seinem Stand in der Liste", () => {
    const { gs, tage, team } = baue();
    const verkauft = gs.rosters.find((r) => r.teamId === team.teamId && r.joinedSeasonId === gs.season.id)!;
    const ohne = { ...gs, rosters: gs.rosters.filter((r) => r.id !== verkauft.id) };
    const [b] = rechneTransferBilanzen(ohne, { anlass: "halbzeit", matchdayId: tage[9]!, now: "t" }, new Set([team.teamId]));
    expect(b!.zeilen).toHaveLength(4);
    expect(b!.zeilen.find((z) => z.playerId === verkauft.playerId)!.verkauft).toBe(true);
  });
});

describe("Transfer-Bilanz: Verletzung", () => {
  it("Ausfall-Spieltage stehen mit ihrer Nummer im Datensatz und senken das Einsatz-Soll nicht unter null", () => {
    const { gs, tage, team } = baue();
    const spieler = gs.rosters.find((r) => r.teamId === team.teamId && r.joinedSeasonId === gs.season.id)!.playerId;
    const mit = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        injuryEvents: [{ eventId: "e1", seasonId: gs.season.id, matchdayId: tage[3]!, teamId: team.teamId, playerId: spieler, fatigueBefore: 50, riskPercent: 10, roll: 1, result: "injured" as const, unavailableUntil: tage[5]!, timestamp: "t" }],
      },
    } as GameState;
    const [b] = rechneTransferBilanzen(mit, { anlass: "halbzeit", matchdayId: tage[9]!, now: "t" }, new Set([team.teamId]));
    const z = b!.zeilen.find((x) => x.playerId === spieler)!;
    expect(z.ausfallTage).toEqual([5, 6]);
    expect(z.ausfallSpieltage).toBe(2);
    const ohne = rechneTransferBilanzen(gs, { anlass: "halbzeit", matchdayId: tage[9]!, now: "t" }, new Set([team.teamId]))[0]!.zeilen.find((x) => x.playerId === spieler)!;
    expect(ohne.ausfallTage).toBeUndefined();
  });
});

describe("Transfer-Bilanz: Erwartung beim Kauf", () => {
  it("Rueckfallregel: Neuzugaenge ohne Schnappschuss bekommen ihn vor dem Spieltag, einmalig und mit Marktwert vom Transfereintrag", () => {
    const { gs, team } = baue({ gespielt: 0 });
    const eingefroren = friereTransferErwartungenEin(gs, "m1");
    const e = Object.values(eingefroren.seasonState.transferErwartungen ?? {}).filter((x) => x.teamId === team.teamId);
    expect(e).toHaveLength(4);
    expect(e.every((x) => x.quelle === "naechster-spieltag" && x.marktwert === 20 && x.kaderRang != null)).toBe(true);
    expect(friereTransferErwartungenEin(eingefroren, "m2")).toBe(eingefroren);
  });

  it("Notbremse aus-sofort: nichts wird eingefroren", () => {
    process.env.OLY_TRANSFER_BILANZ = "aus-sofort";
    const { gs } = baue({ gespielt: 0 });
    expect(friereTransferErwartungenEin(gs, "m1")).toBe(gs);
  });
});

describe("Transfer-Bilanz: Buchung bei Spieltag 10 und 20", () => {
  it("Spieltag 10 legt die Halbzeit fuer alle Teams ab, idempotent; Menschen tragen Raster, KI-Teams nicht", () => {
    const { gs, tage, team, teams } = baue({ mensch: ["__nobody__"] });
    const mensch = { ...gs, teams: gs.teams.map((t) => (t.teamId === team.teamId ? { ...t, humanControlled: true } : t)) };
    const neu = bucheTransferBilanzNachSpieltag(mensch, tage[9]!, "t1");
    const records = neu.seasonState.transferBilanzen ?? [];
    expect(records).toHaveLength(gs.teams.length);
    expect(new Set(records.map((r) => r.teamId)).size).toBe(gs.teams.length);
    expect(records.every((r) => r.anlass === "halbzeit")).toBe(true);
    const meins = records.find((r) => r.teamId === team.teamId)!;
    expect(meins.zeilen.every((z) => z.felder != null)).toBe(true);
    const ki = records.find((r) => r.teamId === teams[1]!.teamId)!;
    expect(ki.zeilen.every((z) => z.felder == null)).toBe(true);
    // Nochmal buchen aendert nichts (gebuchte Bilanzen bleiben).
    expect(bucheTransferBilanzNachSpieltag(neu, tage[9]!, "t2")).toBe(neu);
    // Ein anderer Spieltag bucht nichts.
    expect(bucheTransferBilanzNachSpieltag(mensch, tage[4]!, "t")).toBe(mensch);
  });

  it("ohne gewerteten Spieltag keine Buchung", () => {
    const { gs, tage } = baue({ gespielt: 5 });
    expect(bucheTransferBilanzNachSpieltag(gs, tage[9]!, "t")).toBe(gs);
  });

  it("Saison 2 mit Stempel neu: die Halbzeit wirkt aufs Vertrauen, Saison 1 (Draft) nie", () => {
    const s2 = baue({ saison: 2 });
    const neu2 = bucheTransferBilanzNachSpieltag(s2.gs, s2.tage[9]!, "t");
    const r2 = neu2.seasonState.transferBilanzen!.find((r) => r.teamId === s2.team.teamId)!;
    expect(r2.vertrauen.wirkt).toBe(true);
    expect(Math.abs(r2.vertrauen.gebuchtGesamt)).toBeLessThanOrEqual(0.15);
    const s1 = baue({ saison: 1 });
    const neu1 = bucheTransferBilanzNachSpieltag(s1.gs, s1.tage[9]!, "t");
    const r1 = neu1.seasonState.transferBilanzen!.find((r) => r.teamId === s1.team.teamId)!;
    expect(r1.vertrauen.wirkt).toBe(false);
    expect(r1.vertrauen.gebuchtGesamt).toBe(0);
    expect(transferBilanzGebucht(neu1, s1.team.teamId)).toBe(0);
    expect(transferBilanzZielEntwurf(neu1, s1.team.teamId)!.boardConfidenceDelta).toBe(0);
    // Die Anzeige gibt es trotzdem.
    expect(r1.zeilen.length).toBeGreaterThan(0);
  });

  it("laufender Spielstand: Stempel alt in dieser Saison, die Bilanz wird gezeigt, aber nicht gebucht", () => {
    const { gs, tage, team } = baue();
    const laufend = {
      ...gs,
      seasonState: { ...gs.seasonState, transferBilanzRegel: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "alt" as const }] } },
    } as GameState;
    const neu = bucheTransferBilanzNachSpieltag(laufend, tage[9]!, "t");
    const r = neu.seasonState.transferBilanzen!.find((x) => x.teamId === team.teamId)!;
    expect(r.vertrauen.wirkt).toBe(false);
    expect(transferBilanzGebucht(neu, team.teamId)).toBe(0);
  });

  it("Notbremse aus-sofort: keine Buchung", () => {
    process.env.OLY_TRANSFER_BILANZ = "aus-sofort";
    const { gs, tage } = baue();
    expect(bucheTransferBilanzNachSpieltag(gs, tage[9]!, "t")).toBe(gs);
  });

  it("Halbzeit plus Ende: die Saisongrenze ±0,30 haelt, das Ende bucht nur die Differenz", () => {
    const { gs, tage, team } = baue({ gespielt: 20 });
    // Nur die Leistungen bis Spieltag 10 fuer die Halbzeit.
    const halbGs = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        matchdayResults: gs.seasonState.matchdayResults!.slice(0, 10),
        playerDisciplinePerformances: gs.seasonState.playerDisciplinePerformances!.filter((p) => Number(p.matchdayResultId.slice(4)) <= 10),
      },
    } as GameState;
    const nachHalb = bucheTransferBilanzNachSpieltag(halbGs, tage[9]!, "t1");
    const halb = transferBilanzFuerAnlass(nachHalb, team.teamId, "halbzeit")!;
    const vollGs = { ...gs, seasonState: { ...gs.seasonState, transferBilanzen: nachHalb.seasonState.transferBilanzen } } as GameState;
    const nachEnde = bucheTransferBilanzNachSpieltag(vollGs, tage[19]!, "t2");
    const ende = transferBilanzFuerAnlass(nachEnde, team.teamId, "ende")!;
    expect(ende.vertrauen.gebuchtGesamt).toBe(ende.vertrauen.saisonSumme);
    expect(Math.abs(ende.vertrauen.gebuchtGesamt)).toBeLessThanOrEqual(0.3);
    expect(Math.abs(halb.vertrauen.gebuchtGesamt + ende.vertrauen.gebuchtNeu - ende.vertrauen.saisonSumme)).toBeLessThan(0.0001);
    expect(neuesteTransferBilanz(nachEnde, team.teamId)!.anlass).toBe("ende");
    expect(transferBilanzGebucht(nachEnde, team.teamId)).toBe(ende.vertrauen.saisonSumme);
    // Die Differenz stuetzt sich nur auf die Saison-Summe, nie auf mehr als 0,30 insgesamt.
    expect(Math.abs(halb.vertrauen.gebuchtGesamt + ende.vertrauen.gebuchtNeu)).toBeLessThanOrEqual(0.3);
  });
});

describe("Transfer-Bilanz: Vertrauen laeuft durch die Vorstandsziele", () => {
  it("der Zieleintrag traegt nur ein Vertrauens-Delta (kein Geld) und zaehlt in der Abrechnung", () => {
    const { gs, tage, team } = baue();
    const gebucht = bucheTransferBilanzNachSpieltag(gs, tage[9]!, "t");
    // Die Halbzeit von Hand auf "Volltreffer, wirkt" setzen, damit das Delta eindeutig ist.
    const neu = {
      ...gebucht,
      seasonState: {
        ...gebucht.seasonState,
        transferBilanzen: gebucht.seasonState.transferBilanzen!.map((r) =>
          r.teamId === team.teamId ? { ...r, gesamt: { ...r.gesamt, stufe: 5 as const }, vertrauen: { ...r.vertrauen, wirkt: true, gebuchtGesamt: 0.15, saisonSumme: 0.3 } } : r,
        ),
      },
    } as GameState;
    const delta = transferBilanzGebucht(neu, team.teamId);
    expect(delta).toBe(0.15);
    const z = transferBilanzZielEntwurf(neu, team.teamId);
    expect(z).not.toBeNull();
    expect(z!.status).toBe("open");
    expect(z!.boardConfidenceDelta).toBe(delta);
    expect("rewardCash" in z!).toBe(false);
    expect("penaltyCash" in z!).toBe(false);
    const abrechnung = buildTeamSeasonObjectiveSettlement({
      ...neu,
      seasonState: { ...neu.seasonState, teamSeasonObjectives: [{ seasonId: neu.season.id, teamId: team.teamId, objectiveId: z!.objectiveId, category: "roster", label: z!.label, targetValue: "Solide", currentValue: z!.currentValue, status: "open", boardConfidenceDelta: delta, source: z!.source }] },
    });
    const zeile = abrechnung.rows.find((r) => r.objectiveId === z!.objectiveId);
    expect(zeile).toBeDefined();
    expect(zeile!.boardConfidenceDelta).toBe(delta);
    expect(zeile!.cashDelta).toBe(0);
  });
});

describe("Transfer-Bilanz: Mehrspieler", () => {
  it("jedes Team hat seinen eigenen Datensatz; Menschen und KI rechnen dasselbe; die Meldung nennt nur das eigene Team", () => {
    const { gs, tage, team, teams } = baue();
    const zwei = { ...gs, teams: gs.teams.map((t) => (t.teamId === team.teamId || t.teamId === teams[1]!.teamId ? { ...t, humanControlled: true } : t)) };
    const neu = bucheTransferBilanzNachSpieltag(zwei, tage[9]!, "t");
    const a = transferBilanzFuerAnlass(neu, team.teamId, "halbzeit")!;
    const b = transferBilanzFuerAnlass(neu, teams[1]!.teamId, "halbzeit")!;
    expect(a.teamId).toBe(team.teamId);
    expect(b.teamId).toBe(teams[1]!.teamId);
    expect(a.zeilen.map((z) => z.playerId)).not.toEqual(b.zeilen.map((z) => z.playerId));
    // Das zweite Team hat keine Neuzugaenge: kein Urteil, kein Vertrauen.
    expect(b.zeilen).toHaveLength(0);
    expect(b.gesamt.stufe).toBe(0);
    expect(transferBilanzGebucht(neu, teams[1]!.teamId)).toBe(0);
    const t: TransferBilanzRecord = a;
    const text = meldungTexte(t);
    expect(text.titel).toMatch(/Halbzeit-Bilanz/);
    for (const z of b.zeilen) expect(text.text).not.toContain(z.playerName);
  });
});

function mitBesitz(g: GameState): GameState {
  return {
    ...g,
    seasonState: { ...g.seasonState, teamControlSettings: Object.fromEntries(g.teams.map((t) => [t.teamId, createDefaultTeamControlSettings(t)])) },
  } as GameState;
}

describe("Transfer-Bilanz: Postfach", () => {
  it("die Meldung steht beim Team, dessen Besitzer das Postfach liest, und nur dort", () => {
    const { gs, tage, team, teams } = baue();
    const zwei = { ...gs, teams: gs.teams.map((t) => (t.teamId === team.teamId || t.teamId === teams[1]!.teamId ? { ...t, humanControlled: true } : t)) };
    // Das zweite Menschenteam hat auch einen Neuzugang, damit es eine eigene Meldung bekommt.
    const fremder = zwei.rosters.find((r) => r.teamId === teams[1]!.teamId)!;
    const mitZweitem = {
      ...zwei,
      rosters: zwei.rosters.map((r) => (r.id === fremder.id ? { ...r, joinedSeasonId: zwei.season.id, purchasePrice: 15 } : r)),
    } as GameState;
    const gebucht = bucheTransferBilanzNachSpieltag(mitZweitem, tage[9]!, "t");
    const alle = buildGameInboxItems({ gameState: mitBesitz(gebucht), saveId: "save-x", activeTeamId: team.teamId, now: "2026-12-07T10:00:00.000Z" });
    const items = alle.filter((i) => i.source === "transfer_bilanz");
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((i) => i.teamId === team.teamId || i.teamId === teams[1]!.teamId)).toBe(true);
    const meine = items.find((i) => i.teamId === team.teamId)!;
    expect(meine.itemId).toBe(`transfer_bilanz:save-x:${gebucht.season.id}:${team.teamId}:halbzeit`);
    expect(meine.title).toMatch(/Halbzeit-Bilanz/);
    expect(meine.targetView).toBe("homeV2");
    expect(meine.targetParams.panel).toBe("transfer-bilanz");
    // KI-Teams (nicht menschlich) bekommen keine Meldung.
    expect(items.some((i) => i.teamId === teams[2]!.teamId)).toBe(false);
  });
});

describe("Transfer-Bilanz: lebendes Vertrauen", () => {
  it("das gebuchte Delta steht im lebenden Vertrauen und wird nicht doppelt gezaehlt", async () => {
    const { buildTeamObjectiveOverview, refreshTeamObjectiveState } = await import("@/lib/board/team-season-objectives-service");
    const basis = baue();
    const { tage, team } = basis;
    // Hohes Ausgangsvertrauen, damit die Rechnung nicht an der Untergrenze 1 klemmt.
    const gs = { ...basis.gs, teamIdentities: basis.gs.teamIdentities.map((i) => (i.teamId === team.teamId ? { ...i, boardConfidence: 9 } : i)) } as GameState;
    const gebucht = bucheTransferBilanzNachSpieltag(gs, tage[9]!, "t");
    const delta = transferBilanzGebucht(gebucht, team.teamId);
    // Ein Delta, das auf eine Stelle rundet, damit der Vergleich eindeutig ist: wir setzen die Halbzeit-Buchung von Hand auf Volltreffer.
    const rec = gebucht.seasonState.transferBilanzen!.find((r) => r.teamId === team.teamId)!;
    const stark = {
      ...gebucht,
      seasonState: {
        ...gebucht.seasonState,
        transferBilanzen: gebucht.seasonState.transferBilanzen!.map((r) =>
          r === rec ? { ...r, gesamt: { ...r.gesamt, stufe: 5 as const }, vertrauen: { ...r.vertrauen, wirkt: true, gebuchtGesamt: 0.15, saisonSumme: 0.3 } } : r,
        ),
      },
    } as GameState;
    const ohne = { ...gebucht, seasonState: { ...gebucht.seasonState, transferBilanzen: [] } } as GameState;
    const vorher = buildTeamObjectiveOverview(ohne).boardConfidence[team.teamId]!.value;
    const nachher = buildTeamObjectiveOverview(stark).boardConfidence[team.teamId]!.value;
    expect(nachher - vorher).toBeGreaterThan(0.04);
    expect(nachher - vorher).toBeLessThanOrEqual(0.2 + 1e-9);
    // Der Eintrag steht in den Zielen, mit Status open und ohne Geld; ein zweites Auffrischen aendert den Wert nicht.
    const frisch = refreshTeamObjectiveState(stark);
    const eintrag = frisch.seasonState.teamSeasonObjectives!.find((o) => o.teamId === team.teamId && o.objectiveId === "vorstand-transfer-bilanz")!;
    expect(eintrag.status).toBe("open");
    expect(eintrag.boardConfidenceDelta).toBe(0.15);
    expect(eintrag.rewardCash ?? 0).toBe(0);
    expect(refreshTeamObjectiveState(frisch).seasonState.boardConfidence![team.teamId]!.value).toBe(frisch.seasonState.boardConfidence![team.teamId]!.value);
    void delta;
  });
});
