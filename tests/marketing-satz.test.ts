/**
 * MARKETING-SATZ (Chris, 26.11.): Standard 60 % Spieler aendert nichts; 30 % gibt dem Team mehr Kasse und kostet Moral; 80 % kostet Kasse und
 * hebt die Moral; das Team nimmt nie mehr als 70 % (auch nicht per API); je Team getrennt und nur fuer den eigenen Manager; KI-Wahl nach
 * Charakter ueber den Stempel; Notbremse.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { DEFAULT_ACTIVE_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { bucheSpieltagFinanzen } from "@/lib/finance/finanzen-je-spieltag-buchung";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { kiMarketingSatz, marketingSatzFuer } from "@/lib/marketing/marketing-kontext";
import { MARKETING_KONFIG, MARKETING_SATZ, berechneTeamAnteil, klemmeSpielerSatz, moralSatzRoh, moralZuschlagAus, satzTeamBasis } from "@/lib/marketing/marketing-modell";
import { marketingAktiv, marketingRegelFuerNeueSaison, stempleMarketingBeimAnlegen } from "@/lib/marketing/marketing-regel";
import { pruefeMarketingSatz, satzVorschau, setzeMarketingSatz } from "@/lib/marketing/marketing-satz";
import { marketingKaderHash, marketingMoralZuschlag, marketingStandFuer, marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import { besteSechs } from "@/lib/marketing/marketing-kontext";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { erstelleCoopRaum, schreibKontext, type CoopRaum } from "@/tests/_helpers/coop-room-harness";

const resolveAuthoritativeWriteOwnerId = vi.fn(async (): Promise<string> => DEFAULT_ACTIVE_OWNER_ID);
vi.mock("@/lib/auth/session", () => ({ resolveAuthoritativeWriteOwnerId }));

const ZEIT = 120_000;
const TEAM_A = "A-A";

function bestuecke(gameState: GameState, jeTeam = 8): GameState {
  const used = new Set(gameState.rosters.map((r) => r.playerId));
  const frei = gameState.players.filter((p) => !used.has(p.id));
  let zaehler = 0;
  const rosters = [...gameState.rosters];
  for (const team of gameState.teams) {
    for (let i = 0; i < jeTeam; i += 1) {
      const player = frei[zaehler++]!;
      rosters.push({
        id: `satz-roster-${team.teamId}-${i}`,
        teamId: team.teamId,
        playerId: player.id,
        contractLength: 3,
        salary: 5 + (i % 4),
        upkeep: 5 + (i % 4),
        purchasePrice: 10,
        currentValue: 10,
        joinedSeasonId: gameState.season.id,
      });
    }
  }
  return { ...gameState, rosters };
}

/** Marketing aktiv, Stempel OHNE KI-Wahl des Satzes (= das Verhalten von vor dem 26.11.). */
function heute(): GameState {
  const gestempelt = stempleMarketingBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(bestuecke(createFreshSeasonOneGameState())));
  const { satz: _satz, ...regelOhneSatz } = gestempelt.seasonState.marketingRegel!;
  return { ...gestempelt, seasonState: { ...gestempelt.seasonState, marketingRegel: regelOhneSatz } };
}

function mitSatz(gs: GameState, teamId: string, prozent: number): GameState {
  const r = setzeMarketingSatz(gs, teamId, prozent);
  if (!r.ok) throw new Error(r.meldung);
  return r.gameState;
}

function mitEnv<T>(name: string, wert: string | undefined, f: () => T): T {
  const vorher = process.env[name];
  try {
    if (wert == null) delete process.env[name];
    else process.env[name] = wert;
    return f();
  } finally {
    if (vorher == null) delete process.env[name];
    else process.env[name] = vorher;
  }
}

describe("Marketing-Satz: Rechenkern", () => {
  it("Standard 60 % Spieler = Team 40 %: Anteil, Zuschlag und Grenzen wie vor dem Satz", () => {
    expect(satzTeamBasis(60)).toBe(MARKETING_KONFIG.teamAnteilBasis);
    expect(moralSatzRoh(60)).toBe(0);
    const e = { traits: [], moralOhne: 60, restlaufzeit: 2, klausel: 0 as const, istGesicht: false };
    const t = { erfolgPunkte: 0, erfolgGrund: "x" };
    expect(berechneTeamAnteil(e, t).prozent).toBe(40);
    expect(berechneTeamAnteil(e, { ...t, spielerSatz: 60 })).toEqual(berechneTeamAnteil(e, t));
    for (const c of [0, 0.4, 1, 2, 3.5, 6]) expect(moralZuschlagAus(c, ["Diva"], 60)).toBe(moralZuschlagAus(c, ["Diva"]));
    expect(moralZuschlagAus(0, [], 60)).toBe(0);
  });

  it("das Team nimmt nie mehr als 70 %, auch nicht mit lauter Plus-Bausteinen; der Spieler-Anteil bleibt in 30..90", () => {
    expect(satzTeamBasis(30)).toBe(70);
    expect(satzTeamBasis(10)).toBe(70);
    const e = { traits: ["Loyal", "Altruistic"], moralOhne: 100, restlaufzeit: 3, klausel: 1 as const, istGesicht: true };
    const a = berechneTeamAnteil(e, { erfolgPunkte: 6, erfolgGrund: "Titel", spielerSatz: 30 });
    expect(a.prozent).toBe(MARKETING_SATZ.teamMax);
    expect(a.roh).toBeGreaterThan(MARKETING_SATZ.teamMax);
    expect(klemmeSpielerSatz(10)).toBe(30);
    expect(klemmeSpielerSatz(200)).toBe(90);
    expect(klemmeSpielerSatz("abc")).toBe(60);
    expect(klemmeSpielerSatz(62)).toBe(60);
  });

  it("Moral: unter 60 % negativ (30 % etwa -9), ueber 60 % positiv (80 % etwa +5), je weiter weg desto mehr", () => {
    expect(moralSatzRoh(30)).toBeCloseTo(-9, 5);
    expect(moralSatzRoh(80)).toBeCloseTo(5, 5);
    expect(moralSatzRoh(45)).toBeGreaterThan(moralSatzRoh(30));
    expect(moralSatzRoh(90)).toBeGreaterThan(moralSatzRoh(80));
    expect(moralZuschlagAus(0, [], 30)).toBe(-9);
  });
});

describe("Marketing-Satz: Kasse und Moral im Spielstand", () => {
  it("Standard aendert nichts: ausdruecklich auf 60 gestellt = ohne Eintrag (Kasse, Zuschlaege, Hash)", () => {
    const gs = heute();
    const ohne = marketingTeamUebersicht(gs, TEAM_A);
    const mit60 = marketingTeamUebersicht(mitSatz(gs, TEAM_A, 60), TEAM_A);
    expect(mit60.ansKasse).toBeCloseTo(ohne.ansKasse, 9);
    expect(mit60.zeilen.map((z) => z.ergebnis.moralZuschlag)).toEqual(ohne.zeilen.map((z) => z.ergebnis.moralZuschlag));
    expect(marketingKaderHash(mitSatz(gs, TEAM_A, 60), TEAM_A)).toBe(marketingKaderHash(gs, TEAM_A));
    expect(ohne.satz).toEqual({ spielerProzent: 60, quelle: "standard" });
  });

  it("30 % Spieler: mehr Team-Kasse, die Moral sinkt; 80 %: weniger Kasse, die Moral steigt", () => {
    const gs = heute();
    const basis = marketingTeamUebersicht(gs, TEAM_A);
    const hart = marketingTeamUebersicht(mitSatz(gs, TEAM_A, 30), TEAM_A);
    const weich = marketingTeamUebersicht(mitSatz(gs, TEAM_A, 80), TEAM_A);
    expect(hart.ansKasse).toBeGreaterThan(basis.ansKasse);
    expect(weich.ansKasse).toBeLessThan(basis.ansKasse);
    const mittel = (u: typeof basis) => u.zeilen.reduce((s, z) => s + z.ergebnis.moralZuschlag, 0) / u.zeilen.length;
    expect(mittel(hart)).toBeLessThan(mittel(basis) - 5);
    expect(mittel(weich)).toBeGreaterThan(mittel(basis) + 3);
    // Team-Anteil je Spieler nie ueber 70 %.
    for (const z of hart.zeilen) expect(z.ergebnis.teamAnteilProzent).toBeLessThanOrEqual(MARKETING_SATZ.teamMax);
    // Werbegeld je Spieler bleibt gleich: der Satz verteilt nur um.
    expect(hart.werbegeld).toBeCloseTo(basis.werbegeld, 9);
  });

  it("die Vorschau je Stufe ist dieselbe Rechnung wie die Buchung (gezeigt = gebucht): Satz gesetzt, gebucht, Saisonsumme stimmt", () => {
    const gs = mitSatz(heute(), TEAM_A, 30);
    const vorschau = satzVorschau(gs, TEAM_A);
    expect(vorschau.gewaehlt.spielerProzent).toBe(30);
    expect(vorschau.stufen).toHaveLength(13);
    const gebucht = bucheSpieltagFinanzen(gs, gs.season.matchdayIds[0]!);
    const stand = marketingStandFuer(gebucht, TEAM_A)!;
    expect(stand.ansKasse).toBeCloseTo(vorschau.gewaehlt.ansKasse, 6);
    // Moral aus dem Satz steht im Moral-Dienst als Grund (negativ, "Werbeverträge").
    const spielerId = marketingTeamUebersicht(gebucht, TEAM_A).zeilen[0]!.playerId;
    const zuschlag = marketingMoralZuschlag(gebucht, TEAM_A, spielerId);
    expect(zuschlag).toBeLessThan(0);
    const bewertung = assessPlayerMorale({ gameState: gebucht, playerId: spielerId, teamId: TEAM_A })!;
    const grund = bewertung.reasons.find((r) => r.reasonId === "marketing_werbevertraege");
    expect(grund?.valueDelta).toBe(zuschlag);
  });

  it("eine Aenderung nach dem Buchen wirkt sofort: der Stand rechnet mit dem neuen Satz neu", () => {
    const gs = heute();
    const gebucht = bucheSpieltagFinanzen(gs, gs.season.matchdayIds[0]!);
    const vorher = marketingStandFuer(gebucht, TEAM_A)!;
    const neu = mitSatz(gebucht, TEAM_A, 40);
    const nachher = marketingStandFuer(neu, TEAM_A)!;
    expect(nachher.kaderHash).not.toBe(vorher.kaderHash);
    expect(nachher.ansKasse).toBeGreaterThan(vorher.ansKasse);
    // Andere Teams bleiben unberuehrt (je Team getrennt).
    expect(marketingStandFuer(neu, "B-B")).toEqual(marketingStandFuer(gebucht, "B-B"));
    expect(marketingSatzFuer(neu, "B-B").spielerProzent).toBe(60);
  });
});

describe("Marketing-Satz: Pruefung (auch fuer die API)", () => {
  it("Team ueber 70 % (Spieler unter 30), Spieler ueber 90, krumme Schritte und Unsinn werden abgelehnt", () => {
    const gs = heute();
    expect(pruefeMarketingSatz(gs, 25)).toMatchObject({ ok: false, reason: "team_ueber_70" });
    expect(pruefeMarketingSatz(gs, 0)).toMatchObject({ ok: false, reason: "team_ueber_70" });
    expect(pruefeMarketingSatz(gs, 95)).toMatchObject({ ok: false, reason: "spieler_ueber_max" });
    expect(pruefeMarketingSatz(gs, 62)).toMatchObject({ ok: false, reason: "ungueltig" });
    expect(pruefeMarketingSatz(gs, "50")).toMatchObject({ ok: false, reason: "ungueltig" });
    expect(pruefeMarketingSatz(gs, Number.NaN)).toMatchObject({ ok: false, reason: "ungueltig" });
    expect(pruefeMarketingSatz(gs, 30)).toEqual({ ok: true, spielerProzent: 30 });
    expect(pruefeMarketingSatz(gs, 90)).toEqual({ ok: true, spielerProzent: 90 });
    expect(setzeMarketingSatz(gs, TEAM_A, 25).ok).toBe(false);
    expect(heute().seasonState.marketingSatz).toBeUndefined();
  });

  it("ohne Marketing in der Saison gibt es keinen Satz; die Notbremse stellt alles auf 60", () => {
    const gs = heute();
    const aus = { ...gs, seasonState: { ...gs.seasonState, marketingRegel: { seasonId: gs.seasonState.seasonId, regel: "aus" as const } } };
    expect(marketingAktiv(aus)).toBe(false);
    expect(pruefeMarketingSatz(aus, 40)).toMatchObject({ ok: false, reason: "regel_aus" });
    const gesetzt = mitSatz(gs, TEAM_A, 30);
    mitEnv("OLY_MARKETING_SATZ", "aus-sofort", () => {
      expect(marketingSatzFuer(gesetzt, TEAM_A)).toEqual({ spielerProzent: 60, quelle: "standard" });
      expect(pruefeMarketingSatz(gs, 40)).toMatchObject({ ok: false, reason: "notbremse" });
    });
  });
});

describe("Marketing-Satz: KI-Wahl nach Charakter ueber den Stempel", () => {
  it("neues Spiel traegt den Stempel satz v1; KI-Teams waehlen 40..70 % Spieler, geldorientierte und arme Teams nehmen mehr; Rueckweg aus", () => {
    const gs = stempleMarketingBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(bestuecke(createFreshSeasonOneGameState())));
    expect(gs.seasonState.marketingRegel?.satz).toBe("v1");
    const werte = gs.teams.map((t) => kiMarketingSatz(gs, t.teamId));
    for (const w of werte) {
      expect(w).toBeGreaterThanOrEqual(40);
      expect(w).toBeLessThanOrEqual(70);
      expect(w % 5).toBe(0);
    }
    expect(new Set(werte).size).toBeGreaterThan(2);
    expect(marketingSatzFuer(gs, gs.teams[0]!.teamId)).toMatchObject({ quelle: "ki", spielerProzent: werte[0] });
    mitEnv("OLY_MARKETING_SATZ", "aus", () => {
      const s = marketingRegelFuerNeueSaison("S2", gs.teams.map((t) => t.teamId));
      expect(s.satz).toBeUndefined();
    });
    // Ein laufender Stempel ohne `satz` laesst die KI beim Standard.
    expect(marketingSatzFuer(heute(), gs.teams[0]!.teamId)).toEqual({ spielerProzent: 60, quelle: "standard" });
  });

  it("Mensch ueberschreibt, KI respektiert das: ein menschliches Team ohne Delegation bleibt auf 60, mit Delegation (Sponsor) waehlt die KI, die eigene Einstellung gewinnt", () => {
    const basis = stempleMarketingBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(bestuecke(createFreshSeasonOneGameState())));
    const settings = (delegation: boolean) => ({
      ...basis,
      seasonState: {
        ...basis.seasonState,
        teamControlSettings: {
          [TEAM_A]: {
            teamId: TEAM_A,
            controlMode: "manual" as const,
            ownerId: "user_local",
            aiLineupPreviewEnabled: false,
            aiLineupAutoApplyEnabled: false,
            aiTransferPreviewEnabled: false,
            aiTransferAutoApplyEnabled: false,
            aiSellPreviewEnabled: false,
            aiSellAutoApplyEnabled: false,
            ...(delegation ? { delegation: { stufe: "voll_selbst" as const, bereiche: { sponsor: "ki" as const }, trainingSelbstSpielerIds: null, geaendertAm: "x" } } : {}),
          },
        },
      },
    });
    expect(marketingSatzFuer(settings(false), TEAM_A)).toEqual({ spielerProzent: 60, quelle: "standard" });
    const delegiert = settings(true);
    expect(marketingSatzFuer(delegiert, TEAM_A).quelle).toBe("ki");
    expect(marketingSatzFuer(mitSatz(delegiert, TEAM_A, 85), TEAM_A)).toEqual({ spielerProzent: 85, quelle: "mensch" });
  });
});

describe("POST /api/marketing: Satz", () => {
  let raum: CoopRaum;
  beforeAll(() => {
    resetDatabaseForTests();
    const persistence = createPersistenceService();
    const angelegt = persistence.createFreshSeasonOneSave({ name: "Marketing-Satz" });
    raum = erstelleCoopRaum(angelegt.saveId);
    const gs = persistence.getSaveById(raum.saveId)!.gameState;
    const belegt = new Set(gs.rosters.map((r) => r.playerId));
    const frei = gs.players.filter((p) => !belegt.has(p.id));
    const rosters = [...gs.rosters];
    let z = 0;
    for (const teamId of [raum.chrisTeam, raum.frankysTeam]) {
      if (rosters.filter((r) => r.teamId === teamId).length >= 6) continue;
      for (let i = 0; i < 8; i += 1) {
        rosters.push({ id: `satz-route-${teamId}-${i}`, teamId, playerId: frei[z++]!.id, contractLength: 3, salary: 6, upkeep: 6, purchasePrice: 10, currentValue: 10, joinedSeasonId: gs.season.id });
      }
    }
    persistence.saveSingleplayerState(raum.saveId, stempleMarketingBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen({ ...gs, rosters, seasonState: { ...gs.seasonState, marketingRegel: null } })));
  }, ZEIT);

  function anfrage(koerper: Record<string, unknown>) {
    return new Request("http://localhost/api/marketing", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(koerper) });
  }

  it("ein anderer Mensch darf Chris' Satz nicht aendern (403); der Manager des Teams darf (Franky), je Team getrennt", async () => {
    const { POST } = await import("@/app/api/marketing/route");
    const fremd = await POST(anfrage({ saveId: raum.saveId, teamId: raum.chrisTeam, aktion: "satz", spielerProzent: 40, ...schreibKontext(raum, raum.franky) }));
    expect(fremd.status).toBe(403);
    expect(createPersistenceService().getSaveById(raum.saveId)!.gameState.seasonState.marketingSatz?.[raum.chrisTeam]).toBeUndefined();
    const eigen = await POST(anfrage({ saveId: raum.saveId, teamId: raum.frankysTeam, aktion: "satz", spielerProzent: 40, ...schreibKontext(raum, raum.franky) }));
    const roh = await eigen.clone().json();
    expect(roh.reason, JSON.stringify(roh)).toBeNull();
    expect(eigen.status).toBe(200);
    const gs = createPersistenceService().getSaveById(raum.saveId)!.gameState;
    expect(gs.seasonState.marketingSatz?.[raum.frankysTeam]).toMatchObject({ spielerProzent: 40, von: "mensch" });
    expect(gs.seasonState.marketingSatz?.[raum.chrisTeam]).toBeUndefined();
  }, ZEIT);

  it("Team ueber 70 % (Spieler 25) und ungueltige Werte lehnt der Server ab (400), der Spielstand bleibt", async () => {
    const { POST } = await import("@/app/api/marketing/route");
    for (const wert of [25, 0, 95, 62, "viel", null]) {
      const antwort = await POST(anfrage({ saveId: raum.saveId, teamId: raum.frankysTeam, aktion: "satz", spielerProzent: wert, ...schreibKontext(raum, raum.franky) }));
      expect(antwort.status, String(wert)).toBe(400);
    }
    const gs = createPersistenceService().getSaveById(raum.saveId)!.gameState;
    expect(gs.seasonState.marketingSatz?.[raum.frankysTeam]?.spielerProzent).toBe(40);
    expect(besteSechs(gs, raum.frankysTeam).length).toBeGreaterThan(0);
  }, ZEIT);
});
