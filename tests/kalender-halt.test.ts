/**
 * Gemeinsame Halte (P3, `lib/season/kalender-halt.ts`): „Fertig“ je Mensch und Woche ohne Spiel.
 */
import { describe, expect, it } from "vitest";
import type { GameState, TeamDelegation } from "@/lib/data/olyDataTypes";
import { applyChrisFrankyOwnershipToTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { bereicheDerWoche, kalenderHaltStand, meldeKalenderFertig, type KalenderHaltRaum } from "@/lib/season/kalender-halt";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { spieltagStandFuerRaum } from "@/lib/room/spieltag-stand";
import type { OlyRoomState } from "@/types/game";

const TEAMS = ["T-A", "T-B", "T-C", "T-KI"].map((teamId) => ({ teamId, name: teamId }));

/** Chris führt T-A, Franky T-B, Ramona (wenn gewünscht) T-C; der Rest ist KI. Draft ist durch. */
function spiel({ franky = true, ramona = false } = {}): GameState {
  const teams = TEAMS as unknown as GameState["teams"];
  return stempleSaisonKalenderNeuesSpiel({
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: "season-1", matchdayIds: Array.from({ length: 20 }, (_, i) => `md-${i + 1}`), currentMatchday: 1 },
    matchdayState: { matchdayId: "md-1", status: "planning" },
    teams,
    rosters: ["T-A", "T-B"].flatMap((teamId) => Array.from({ length: 7 }, (_, i) => ({ teamId, playerId: `${teamId}-p${i}` }))),
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      teamControlSettings: applyChrisFrankyOwnershipToTeamControlSettings(teams, ["T-A"], franky ? ["T-B"] : [], null, ramona ? ["T-C"] : []),
    },
  } as unknown as GameState);
}

function delegiere(gs: GameState, teamId: string, delegation: TeamDelegation): GameState {
  const alle = gs.seasonState.teamControlSettings!;
  return { ...gs, seasonState: { ...gs.seasonState, teamControlSettings: { ...alle, [teamId]: { ...alle[teamId]!, delegation } } } };
}

function raum(sitze: Array<{ id: string; role: "host" | "player"; team: string; offline?: boolean }>): KalenderHaltRaum {
  return {
    roomParticipants: sitze.map((s) => ({ participantId: s.id, userId: `user-${s.id}`, displayName: s.id, role: s.role, connectionStatus: s.offline ? "offline" : "connected" })),
    teamOwnership: sitze.map((s) => ({ teamId: s.team, controllerType: "human", participantId: s.id })),
  } as unknown as KalenderHaltRaum;
}

const woche = (gs: GameState) => kalenderFuer(gs)!.aktuell.nr;

function fertig(gs: GameState, teamId: string, r: KalenderHaltRaum | null = null, setzen = true) {
  const ergebnis = meldeKalenderFertig(gs, { teamId, wocheNr: woche(gs), fertig: setzen }, r);
  if (!ergebnis.ok) throw new Error(ergebnis.grund);
  return ergebnis;
}

describe("allein", () => {
  it("ein Klick je Woche genügt", () => {
    let gs = spiel({ franky: false });
    for (const nr of [1, 2, 3]) {
      expect(woche(gs)).toBe(nr);
      const e = fertig(gs, "T-A");
      expect(e.weiter).toBe(true);
      gs = e.gameState;
    }
    expect(kalenderFuer(gs)!.aktuell.art).toBe("spieltag");
    expect(kalenderHaltStand(gs)).toBeNull();
    expect(meldeKalenderFertig(gs, { teamId: "T-A", wocheNr: woche(gs) })).toMatchObject({ ok: false, grund: "kein_halt" });
  });

  it("ein KI-Team meldet niemanden fertig", () => {
    expect(meldeKalenderFertig(spiel(), { teamId: "T-KI", wocheNr: 1 })).toMatchObject({ ok: false, grund: "kein_mensch" });
  });
});

describe("zwei Menschen", () => {
  const beide = raum([
    { id: "Chris", role: "host", team: "T-A" },
    { id: "Franky", role: "player", team: "T-B" },
  ]);

  it("es geht erst weiter, wenn beide fertig sind", () => {
    const erster = fertig(spiel(), "T-A", beide);
    expect(erster).toMatchObject({ weiter: false, wartetAuf: ["Franky"] });
    expect(woche(erster.gameState)).toBe(1);
    const zweiter = fertig(erster.gameState, "T-B", beide);
    expect(zweiter.weiter).toBe(true);
    expect(woche(zweiter.gameState)).toBe(2);
    // Die Meldungen der alten Woche gelten nicht für die neue.
    expect(kalenderHaltStand(zweiter.gameState, beide)!.wartetAuf).toEqual(["Chris", "Franky"]);
  });

  it("Doppelklick und alter Bildschirm überspringen nichts", () => {
    const erster = fertig(spiel(), "T-A", beide);
    const nochmal = fertig(erster.gameState, "T-A", beide);
    expect(nochmal.weiter).toBe(false);
    const durch = fertig(nochmal.gameState, "T-B", beide);
    expect(meldeKalenderFertig(durch.gameState, { teamId: "T-B", wocheNr: 1 }, beide)).toMatchObject({ ok: false, grund: "woche_vorbei" });
  });

  it("„Fertig“ lässt sich zurücknehmen", () => {
    const erster = fertig(spiel(), "T-A", beide);
    const zurueck = fertig(erster.gameState, "T-A", beide, false);
    const zweiter = fertig(zurueck.gameState, "T-B", beide);
    expect(zweiter).toMatchObject({ weiter: false, wartetAuf: ["Chris"] });
  });

  it("ohne Raum (getrennte Anmeldungen) zählt der Besitzer im Spielstand", () => {
    const erster = fertig(spiel(), "T-A");
    expect(erster).toMatchObject({ weiter: false, wartetAuf: ["Franky"] });
    expect(fertig(erster.gameState, "T-B").weiter).toBe(true);
  });

  it("Wiederverbinden: die Meldung steht im Spielstand, auch mit neuen Sitzen", () => {
    const erster = fertig(spiel(), "T-A", beide);
    const geladen = JSON.parse(JSON.stringify(erster.gameState)) as GameState;
    const neu = raum([
      { id: "Chris-neu", role: "host", team: "T-A" },
      { id: "Franky-neu", role: "player", team: "T-B" },
    ]);
    const stand = kalenderHaltStand(geladen, neu)!;
    expect(stand.menschen.map((m) => [m.name, m.status])).toEqual([["Chris-neu", "fertig"], ["Franky-neu", "offen"]]);
    expect(fertig(geladen, "T-B", neu).weiter).toBe(true);
  });
});

describe("Abwesende", () => {
  const nurChris = raum([{ id: "Chris", role: "host", team: "T-A" }]);

  it("ohne Delegation hält der Abwesende auf, auch wenn er nie im Raum war", () => {
    const e = fertig(spiel(), "T-A", nurChris);
    expect(e).toMatchObject({ weiter: false, wartetAuf: ["Franky"] });
    expect(kalenderHaltStand(e.gameState, nurChris)!.menschen[1]).toMatchObject({ name: "Franky", offline: true, status: "offen" });
  });

  it("ein getrennter Sitz hält ohne Delegation auf", () => {
    const getrennt = raum([
      { id: "Chris", role: "host", team: "T-A" },
      { id: "Franky", role: "player", team: "T-B", offline: true },
    ]);
    const e = fertig(spiel(), "T-A", getrennt);
    expect(e).toMatchObject({ weiter: false, wartetAuf: ["Franky"] });
    expect(kalenderHaltStand(e.gameState, getrennt)!.menschen[1]!.offline).toBe(true);
  });

  it("mit Delegation wird nicht gewartet", () => {
    const gs = delegiere(spiel(), "T-B", { stufe: "voll_ki" });
    expect(kalenderHaltStand(gs, nurChris)!.menschen[1]!.status).toBe("delegiert");
    expect(fertig(gs, "T-A", nurChris).weiter).toBe(true);
  });

  it("nachträglich delegiert: der nächste Klick geht durch", () => {
    const wartet = fertig(spiel(), "T-A", nurChris);
    const gs = delegiere(wartet.gameState, "T-B", { stufe: "voll_ki" });
    expect(fertig(gs, "T-A", nurChris).weiter).toBe(true);
  });

  it("gezählt wird je Bereich der Woche (Ramona, Halbautomatik: Käufe selbst)", () => {
    const gs = spiel({ franky: false, ramona: true });
    // Woche 1 (Vorstand, Sponsor) hat sie abgegeben, Woche 2 (Markt) nicht.
    const eins = fertig(gs, "T-A");
    expect(eins.weiter).toBe(true);
    const zwei = fertig(eins.gameState, "T-A");
    expect(zwei).toMatchObject({ weiter: false, wartetAuf: ["Ramona"] });
    const nurMarkt = delegiere(zwei.gameState, "T-C", { stufe: "halbautomatik", bereiche: { transfers: "ki" } });
    expect(fertig(nurMarkt, "T-A").weiter).toBe(true);
  });

  it("der große Abend wartet auf jeden, der nicht alles abgegeben hat", () => {
    const abend = { art: "postseason" as const, imBlock: 2 };
    expect(bereicheDerWoche(abend).length).toBeGreaterThan(5);
  });

  it("drei Menschen", () => {
    const gs = spiel({ ramona: true });
    const zwei = delegiere(gs, "T-C", { stufe: "voll_selbst" });
    const a = fertig(zwei, "T-A");
    expect(a.wartetAuf).toEqual(["Franky", "Ramona"]);
    const b = fertig(a.gameState, "T-B");
    expect(b).toMatchObject({ weiter: false, wartetAuf: ["Ramona"] });
    expect(fertig(b.gameState, "T-C").weiter).toBe(true);
  });
});

describe("Sperren", () => {
  it("ohne Kalender (laufender Spielstand) passiert nichts", () => {
    const gs = spiel();
    const alt = { ...gs, seasonState: { ...gs.seasonState, saisonKalender: null } };
    expect(kalenderHaltStand(alt)).toBeNull();
    expect(meldeKalenderFertig(alt, { teamId: "T-A", wocheNr: 1 })).toMatchObject({ ok: false, grund: "kein_halt" });
  });

  it("solange der Startdraft offen ist, endet keine Woche", () => {
    const gs = { ...spiel(), rosters: [] };
    expect(kalenderHaltStand(gs)!.gesperrt).toBe("draft");
    expect(meldeKalenderFertig(gs, { teamId: "T-A", wocheNr: 1 })).toMatchObject({ ok: false, grund: "draft_laeuft" });
  });
});

describe("zu dritt", () => {
  const drei = raum([
    { id: "chris", role: "host", team: "T-A" },
    { id: "franky", role: "player", team: "T-B" },
    { id: "ramona", role: "player", team: "T-C" },
  ]);
  (drei.roomParticipants[2] as { ownerId?: string }).ownerId = "ramona_local";

  it("die Woche geht erst weiter, wenn alle drei fertig sind, und nennt die fehlenden", () => {
    let gs = spiel({ ramona: true });
    // Ramona steht sonst auf Halbautomatik (Transfers selbst), in Preseason-Woche 1 ist Vorstand und Sponsor KI: alles selbst.
    gs = delegiere(gs, "T-C", { stufe: "voll_selbst" });
    const chris = fertig(gs, "T-A", drei);
    expect(chris.weiter).toBe(false);
    expect(chris.wartetAuf).toEqual(["franky", "ramona"]);
    const franky = fertig(chris.gameState, "T-B", drei);
    expect(franky.weiter).toBe(false);
    expect(franky.wartetAuf).toEqual(["ramona"]);
    expect(fertig(franky.gameState, "T-C", drei).weiter).toBe(true);
  });
});

describe("Raum-Anzeige während der Wochen ohne Spiel", () => {
  const sitze = raum([
    { id: "chris", role: "host", team: "T-A" },
    { id: "franky", role: "player", team: "T-B" },
  ]);
  const stand = (gs: GameState) => spieltagStandFuerRaum(gs, sitze as unknown as OlyRoomState);
  // Preseason Woche 3 lässt sich nur mit spielfähigem Kader beenden.
  const mitKadern = (): GameState => ({
    ...spiel(),
    rosters: ["T-A", "T-B"].flatMap((teamId) => Array.from({ length: 7 }, (_, i) => ({ teamId, playerId: `${teamId}-${i}` }))) as unknown as GameState["rosters"],
  });

  it("meldet erst einen Spieltag, wenn die letzte Woche davor vorbei ist", () => {
    let gs = mitKadern();
    while (kalenderHaltStand(gs, sitze)) {
      expect(stand(gs).art).toBe("keiner");
      const chris = fertig(gs, "T-A", sitze);
      gs = chris.weiter ? chris.gameState : fertig(chris.gameState, "T-B", sitze).gameState;
    }
    expect(stand(gs).art).not.toBe("keiner");
  });

  it("ein später Klick auf die letzte Woche ist „schon vorbei“, kein Fehler", () => {
    let gs = mitKadern();
    let letzte = 0;
    while (kalenderHaltStand(gs, sitze)) {
      letzte = woche(gs);
      const chris = fertig(gs, "T-A", sitze);
      gs = chris.weiter ? chris.gameState : fertig(chris.gameState, "T-B", sitze).gameState;
    }
    expect(meldeKalenderFertig(gs, { teamId: "T-B", wocheNr: letzte }, sitze)).toMatchObject({ ok: false, grund: "woche_vorbei" });
  });
});
