import { describe, expect, it } from "vitest";

import type { GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { baueTaktPlan, entscheideLeertaste, ersterKritischerSprung } from "@/lib/foundation/foundation-takt-plan";
import { buildGameInboxItems } from "@/lib/foundation/game-inbox-service";
import { istOffeneAusfallPflicht } from "@/lib/foundation/inbox-ausfall-pflicht";
import { absenderFuerMeldung, baueModell } from "@/lib/foundation/inbox-postfach";
import { setzeInboxGelesen } from "@/lib/foundation/inbox-gelesen";
import { abonnierePostfachFokus, getPostfachFokus, nimmPostfachFokus, setzePostfachFokus } from "@/lib/foundation/postfach-fokus-store";

/** ROTE PFLICHT-MELDUNGEN (16.12.): neue Verletzung und Sperre, ungelesen kritisch, gelesen Info; nur für menschliche Teams. */
const team = (teamId: string, human: boolean): Team =>
  ({ teamId, shortCode: teamId, name: teamId, budget: 100, cash: 50, identityId: teamId, humanControlled: human, rosterLimit: 12, logoPath: null }) as Team;
const spieler = (id: string, name: string): Player =>
  ({
    id, name, rating: 50, marketValue: 10, salaryDemand: 2, pps: null, ovr: null, className: "Runner", race: "Human", alignment: "neutral", gender: "n/a",
    subclasses: [], traitsPositive: [], traitsNegative: [], coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, preferredDisciplineIds: [], disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 }, flavorEn: "", flavorDe: "", fatigue: 10, form: 0, potential: 0, trainingMode: "mittel",
    currentXP: 0, injuryStatus: "healthy",
  }) as Player;

const MD = ["s-md-1", "s-md-2", "s-md-3", "s-md-4"];
const steuerung = (teamId: string, controlMode: "manual" | "ai") => ({
  teamId, controlMode, ownerId: controlMode === "manual" ? "user_local" : "ai", ownerSlot: "user", displayLabel: teamId,
  aiLineupPreviewEnabled: false, aiLineupApplyEnabled: false, aiLineupAutoApplyEnabled: false, aiTransferPreviewEnabled: false,
  aiTransferAutoApplyEnabled: false, aiSellPreviewEnabled: false, aiSellAutoApplyEnabled: false,
});

function spielstand(): GameState {
  const spieler4 = [spieler("p-verletzt", "Vera"), spieler("p-gesperrt", "Gero"), spieler("p-ki-gesperrt", "Kira")];
  return {
    gamePhase: "season_active",
    season: { id: "s", name: "S", year: 2028, currentMatchday: 2, matchdayIds: MD },
    seasonState: {
      seasonId: "s", schedule: [], standings: {},
      teamControlSettings: { "M-M": steuerung("M-M", "manual"), "K-I": steuerung("K-I", "ai") },
      matchdayResults: [{ id: "r1", seasonId: "s", matchdayId: "s-md-1", status: "preview_applied", updatedAt: "2028-01-01T00:00:00Z" }],
      playerAvailabilityState: [
        { playerId: "p-verletzt", teamId: "M-M", fatigue: 20, injuryStatus: "injured", injuryUntilMatchday: "s-md-3", injuredAtSeasonId: "s", injuredAtMatchdayId: "s-md-1", injuryReason: "x" },
      ],
      kartenKonto: {
        version: 1,
        spieler: {},
        sperren: [
          { spielerId: "p-gesperrt", grund: "rot", gebuchtSaisonId: "s", gebuchtMatchdayId: "s-md-1", sperreSaisonId: "s", sperreMatchdayId: "s-md-2" },
          { spielerId: "p-ki-gesperrt", grund: "gelb5", gebuchtSaisonId: "s", gebuchtMatchdayId: "s-md-1", sperreSaisonId: "s", sperreMatchdayId: "s-md-2" },
        ],
      },
    },
    matchdayState: { matchdayId: "s-md-2", status: "open", resolvedFixtureIds: ["s-md-1"] },
    teams: [team("M-M", true), team("K-I", false)],
    players: spieler4,
    rosters: [
      { teamId: "M-M", playerId: "p-verletzt", contractLength: 2, salary: 2 },
      { teamId: "M-M", playerId: "p-gesperrt", contractLength: 2, salary: 2 },
      { teamId: "K-I", playerId: "p-ki-gesperrt", contractLength: 2, salary: 2 },
    ],
    disciplines: [], transferHistory: [], teamIdentities: [],
  } as unknown as GameState;
}

const baue = (gameState: GameState) =>
  buildGameInboxItems({ saveId: "save-1", gameState, activeTeamId: "M-M", activeOwnerId: "user_local", hostMode: true });
const pflicht = (items: ReturnType<typeof baue>) => items.filter((item) => item.source === "ausfall_pflicht");

describe("rote Pflicht-Meldungen: Verletzung und Sperre", () => {
  it("meldet neue Verletzung und Sperre des menschlichen Teams, rot markiert, mit Dauer, ohne „Weiter“ zu sperren", () => {
    const liste = pflicht(baue(spielstand()));
    const verletzt = liste.find((item) => item.playerId === "p-verletzt");
    const gesperrt = liste.find((item) => item.playerId === "p-gesperrt");
    expect(verletzt).toMatchObject({ severity: "warning", teamId: "M-M", title: "Verletzt: Vera" });
    expect(verletzt?.targetParams).toMatchObject({ art: "verletzung", spieltage: 2, zurueck: "Spieltag 4" });
    expect(verletzt?.description).toContain("2 Spieltage");
    expect(gesperrt).toMatchObject({ severity: "warning", title: "Gesperrt: Gero" });
    expect(gesperrt?.targetParams).toMatchObject({ art: "sperre", grund: "Rote Karte", spieltage: 1, zurueck: "Spieltag 3" });
    expect(verletzt?.targetParams.rot).toBe(true);
    expect(istOffeneAusfallPflicht(verletzt!)).toBe(false);
  });

  it("KI-Teams bekommen keine Meldung", () => {
    expect(pflicht(baue(spielstand())).some((item) => item.playerId === "p-ki-gesperrt")).toBe(false);
  });

  it("ohne gewerteten Spieltag oder alte Verletzung gibt es keine Verletzungsmeldung (nur die Sperre bleibt)", () => {
    const alt = spielstand();
    alt.seasonState.matchdayResults = [{ id: "r1", seasonId: "s", matchdayId: "s-md-1", status: "preview_applied" }, { id: "r2", seasonId: "s", matchdayId: "s-md-2", status: "preview_applied" }] as never;
    expect(pflicht(baue(alt)).some((item) => item.playerId === "p-verletzt")).toBe(false);
  });

  it("gelesen ist die Meldung Info und hält nichts mehr auf (je Manager getrennt)", () => {
    const gs = spielstand();
    const ids = pflicht(baue(gs)).map((item) => item.itemId);
    const gelesen = setzeInboxGelesen(gs, "user_local", ids, true);
    const danach = pflicht(baue(gelesen));
    expect(danach).toHaveLength(2);
    expect(danach.every((item) => item.severity === "info" && !istOffeneAusfallPflicht(item))).toBe(true);
    const fremd = setzeInboxGelesen(gs, "franky", ids, true);
    expect(pflicht(baue(fremd)).every((item) => item.severity === "warning")).toBe(true);
  });

  it("Postfach: Absender Teamarzt bzw. Spieltag, reine Lese-Briefe stehen nie unter „hält auf“", () => {
    const gs = spielstand();
    const items = baue(gs);
    const modell = baueModell({ items: items.filter((item) => item.teamId === "M-M"), gelesen: new Set(), ordner: "post", absender: "alle", sortierung: "dring", nurUngelesen: false });
    const haelt = modell.haelt.map((eintrag) => eintrag.item.source);
    expect(haelt).not.toContain("ausfall_pflicht");
    const verletzt = items.find((item) => item.itemId.startsWith("ausfall_verletzung"))!;
    const gesperrt = items.find((item) => item.itemId.startsWith("ausfall_sperre"))!;
    expect(absenderFuerMeldung(verletzt)).toBe("teamarzt");
    expect(absenderFuerMeldung(gesperrt)).toBe("spieltag");
    const gelesen = baue(setzeInboxGelesen(gs, "user_local", [verletzt.itemId, gesperrt.itemId], true)).filter((item) => item.teamId === "M-M");
    const danach = baueModell({ items: gelesen, gelesen: new Set(), ordner: "post", absender: "alle", sortierung: "dring", nurUngelesen: false });
    expect(danach.haelt.some((eintrag) => eintrag.item.source === "ausfall_pflicht")).toBe(false);
  });
});

describe("rot bleibt rot, anhalten nur bei Ausfall in der Aufstellung (02.01.)", () => {
  const mitAufstellung = (spielerId: string) => {
    const gs = spielstand();
    gs.seasonState.lineupDrafts = [
      { lineupId: "l1", saveId: "save-1", seasonId: "s", matchdayId: gs.matchdayState.matchdayId, teamId: "M-M", status: "draft", createdAt: "", updatedAt: "", entries: [{ disciplineId: "d", disciplineSide: "d1", slotIndex: 0, playerId: spielerId, activePlayerId: spielerId }] },
    ] as never;
    return gs;
  };
  it("Gesperrter in der Aufstellung hält an, auch gelesen; der andere Ausfall nicht", () => {
    const gs = mitAufstellung("p-gesperrt");
    const liste = pflicht(baue(gs));
    const gesperrt = liste.find((item) => item.playerId === "p-gesperrt")!;
    expect(gesperrt.severity).toBe("critical");
    expect(istOffeneAusfallPflicht(gesperrt)).toBe(true);
    expect(liste.find((item) => item.playerId === "p-verletzt")!.severity).toBe("warning");
    const gelesen = pflicht(baue(setzeInboxGelesen(gs, "user_local", [gesperrt.itemId], true)));
    expect(gelesen.find((item) => item.playerId === "p-gesperrt")!.severity).toBe("critical");
  });
  it("Verletzter in der Aufstellung: genau eine haltende Meldung", () => {
    const alle = baue(mitAufstellung("p-verletzt")).filter((item) => item.playerId === "p-verletzt" && item.severity === "critical");
    expect(alle).toHaveLength(1);
  });
});

describe("Leertaste führt zuerst zur roten Pflicht-Meldung", () => {
  const fluss = (stepId: string, status: "blocked" | "pending") => ({ stepId, label: stepId, cta: stepId, status, targetView: "lineup", blockers: status === "blocked" ? ["x"] : [], warnings: [] }) as never;
  it("die Pflicht-Meldung steht vor einem roten Schritt des Spieltagsablaufs; nach dem Lesen springt die Leertaste zum Schritt", () => {
    const sprünge: string[] = [];
    const plan = (pflichtOffen: boolean) =>
      baueTaktPlan({
        steps: [fluss("set_lineup", "blocked")],
        currentStepId: "set_lineup",
        formatGrund: (g: string) => g,
        sprungZuSchritt: () => () => { sprünge.push("schritt"); },
        inbox: [
          ...(pflichtOffen ? [{ id: "ausfall_verletzung:x", title: "Verletzt: Vera", detail: "", severity: "critical" as const, sprung: () => { sprünge.push("postfach"); }, pflicht: true }] : []),
        ],
      });
    const offen = plan(true);
    expect(offen.kritisch[0].vorrang).toBe(true);
    expect(entscheideLeertaste({ textZiel: false, dialogOffen: false, eigeneLeertaste: false, deaktiviert: false, anzahlKritisch: offen.kritisch.length })).toBe("springen");
    ersterKritischerSprung(offen)?.();
    expect(sprünge).toEqual(["postfach"]);
    ersterKritischerSprung(plan(false))?.();
    expect(sprünge).toEqual(["postfach", "schritt"]);
  });
});

describe("Postfach-Fokus", () => {
  it("wird einmal abgeholt und meldet Hörer", () => {
    let gerufen = 0;
    const ab = abonnierePostfachFokus(() => { gerufen += 1; });
    setzePostfachFokus("a");
    expect(getPostfachFokus()).toBe("a");
    expect(nimmPostfachFokus()).toBe("a");
    expect(nimmPostfachFokus()).toBeNull();
    expect(gerufen).toBe(1);
    ab();
  });
});

describe("alter Eintrag „Verletzter Spieler“: rot nur, wenn der Verletzte in der Einsatzliste steht", () => {
  const entwurf = (spielerId: string, matchdayId = "s-md-3") => ({
    lineupId: "l1", saveId: "save-1", seasonId: "s", matchdayId, teamId: "M-M", status: "draft", createdAt: "", updatedAt: "",
    entries: [{ disciplineId: "d", disciplineSide: "d1", slotIndex: 0, playerId: spielerId, activePlayerId: spielerId }],
  });
  // Eine ÄLTERE Verletzung: seither wurde ein weiterer Spieltag gewertet, die Pflicht-Meldung gibt es dafür nicht mehr.
  const aelter = () => {
    const gs = spielstand();
    gs.seasonState.matchdayResults = [{ id: "r1", seasonId: "s", matchdayId: "s-md-1", status: "preview_applied" }, { id: "r2", seasonId: "s", matchdayId: "s-md-2", status: "preview_applied" }] as never;
    gs.matchdayState = { ...gs.matchdayState, matchdayId: "s-md-3" };
    gs.seasonState.playerAvailabilityState![0]!.injuryUntilMatchday = "s-md-4";
    return gs;
  };
  const alt = (gs: GameState) => baue(gs).find((item) => item.source === "player_health_injury" && item.playerId === "p-verletzt");

  it("ohne Einsatzliste hält die Karte nicht auf (die fehlende Liste meldet sich selbst)", () => {
    expect(alt(aelter())?.severity).toBe("info");
  });
  it("die Kennung bleibt über die Spieltage gleich, gelesen bleibt damit gelesen (02.01.)", () => {
    const spaeter = aelter();
    spaeter.matchdayState = { ...spaeter.matchdayState, matchdayId: "s-md-4" };
    expect(alt(spaeter)?.itemId).toBe(alt(aelter())?.itemId);
  });
  it("Verletzter in der Einsatzliste: kritisch; Einsatzliste ohne ihn: Info", () => {
    const mit = aelter();
    mit.seasonState.lineupDrafts = [entwurf("p-verletzt")] as never;
    expect(alt(mit)?.severity).toBe("critical");
    const ohne = aelter();
    ohne.seasonState.lineupDrafts = [entwurf("p-gesperrt")] as never;
    expect(alt(ohne)?.severity).toBe("info");
  });

  it("ist Disziplin 1 schon gewertet, steht die Aufstellung fest: Info statt Halt", () => {
    const gs = aelter();
    gs.seasonState.lineupDrafts = [entwurf("p-verletzt")] as never;
    gs.seasonState.matchdayResults = [...gs.seasonState.matchdayResults!, { id: "r3", seasonId: "s", matchdayId: "s-md-3", status: "preview_applied" }] as never;
    expect(alt(gs)?.severity).toBe("info");
  });

  it("Karriereende: Titel sagt es, ohne Rückkehr (01.01.)", () => {
    const gs = aelter();
    gs.seasonState.karriereBuch = {
      seasonId: "s",
      entscheidungen: [{ playerId: "p-verletzt", ende: true, verletzung: { matchdayId: "s-md-1" } }],
    } as never;
    expect(alt(gs)?.title).toMatch(/^Karriereende: /);
    expect(alt(gs)?.description).not.toMatch(/bis Spieltag|fällt aus/);
  });

  it("neue Verletzung steht nur einmal im Postfach (23.12.)", () => {
    expect(alt(spielstand())).toBeUndefined();
    const ids = pflicht(baue(spielstand())).map((item) => item.itemId);
    expect(alt(setzeInboxGelesen(spielstand(), "user_local", ids, true))).toBeUndefined();
  });
  it("gelesen, aber der Verletzte steht noch in der Einsatzliste: die Karte kommt wieder rot", () => {
    const ids = pflicht(baue(spielstand())).map((item) => item.itemId);
    const gs = setzeInboxGelesen(spielstand(), "user_local", ids, true);
    gs.seasonState.lineupDrafts = [entwurf("p-verletzt", "s-md-2")] as never;
    expect(alt(gs)?.severity).toBe("critical");
  });
});
