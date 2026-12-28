import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { weiterAnsicht } from "@/lib/foundation/battle-arena/arena-spielende";
import {
  arenaSteuerungGesperrt,
  createRoomArenaState,
  getRoomArenaWeiterAnsicht,
  normalizeRoomArenaState,
  setRoomArenaParticipantWeiterBereit,
  startRoomArena,
  switchRoomArenaDisciplinePhase,
  weiterKnopfGesperrt,
} from "@/lib/room/arena-sync-state";
import type { OlyRoomState, RoomArenaState, RoomParticipant } from "@/types/game";

/**
 * ZU ZWEIT IN DER BATTLE ARENA, VON DISZIPLIN 1 BIS ZUR SPIELTAGSWERTUNG (23.12.).
 *
 * Der Raum blieb nach dem Start im Bereit-Tor ("ready_check"), dessen Knopf nur die alte Bühne zeigt: in der Battle Arena waren
 * Weiter, Bereit und Disziplinwahl bei beiden gesperrt. Dieser Test geht den Weg mit den Funktionen, die Server und Oberfläche
 * benutzen.
 */

function teilnehmer(participantId: string, role: "A" | "B", offline = false): RoomParticipant {
  return {
    participantId,
    userId: participantId,
    displayName: participantId === "chris" ? "Chris" : "Franky",
    role,
    controlledTeamIds: [`team-${participantId}`],
    connectionStatus: offline ? "offline" : "connected",
    readyState: "ready",
    lastSeenAt: "2026-12-23T00:00:00.000Z",
  } as unknown as RoomParticipant;
}

function raum(frankyOffline = false) {
  return { roomParticipants: [teilnehmer("chris", "A"), teilnehmer("franky", "B", frankyOffline)] };
}

function frischGestartet(): RoomArenaState {
  const state = {
    ...raum(),
    multiplayerRoom: { saveId: "save", activeSeasonId: "season-1", activeMatchday: 1 },
    arenaSyncState: createRoomArenaState({ saveId: "save" }),
  } as unknown as OlyRoomState;
  return startRoomArena({ state, participantId: "chris", maxSlotRevealCountByDiscipline: { d1: 6, d2: 6 } });
}

/** Das, was ein Browser aus dem Raum-Zustand ableitet (Battle Arena). */
function browser(arena: RoomArenaState, wer: "chris" | "franky", raumStand = raum(), wirdGebucht = false) {
  const istHost = wer === "chris";
  const anwesende = getRoomArenaWeiterAnsicht(raumStand, arena, wer);
  const gesperrt = arenaSteuerungGesperrt({ imRaum: true, istHost, battleArena: true, bereitTorAktiv: arena.status === "ready_check" });
  const knopf = weiterAnsicht({
    label: "Disziplin 2",
    gesperrt: weiterKnopfGesperrt({ wirdGebucht, steuerungGesperrt: gesperrt, mitspieler: anwesende.mitspieler != null }),
    mitspieler: anwesende.mitspieler,
    onBereit: anwesende.mitspieler ? () => {} : null,
    wartet: wirdGebucht,
  });
  return { gesperrt, knopf, alleBereit: anwesende.alleBereit };
}

describe("Zu zweit durch den Spieltag (Battle Arena)", () => {
  it("Disziplin 1: trotz Bereit-Tor im Raum steuert der Host, der Gast nicht", () => {
    const arena = frischGestartet();
    expect(arena.status).toBe("ready_check");
    expect(browser(arena, "chris").gesperrt).toBe(false);
    expect(browser(arena, "franky").gesperrt).toBe(true);
  });

  it("nach Disziplin 1 drücken beide Bereit, der Host wechselt, beide landen in Disziplin 2, dann steht der Abschluss frei", () => {
    let arena = frischGestartet();
    // Beide Bereit-Knöpfe sind drückbar, auch beim Gast.
    for (const wer of ["chris", "franky"] as const) {
      expect(browser(arena, wer).knopf).toMatchObject({ aktion: "bereit", text: "Bereit", gesperrt: false });
    }
    arena = setRoomArenaParticipantWeiterBereit({ arenaState: arena, participantId: "franky", bereit: true });
    expect(browser(arena, "chris")).toMatchObject({ alleBereit: false, knopf: { satz: "Wartet auf dich" } });
    arena = setRoomArenaParticipantWeiterBereit({ arenaState: arena, participantId: "chris", bereit: true });
    expect(browser(arena, "chris").alleBereit).toBe(true);

    arena = switchRoomArenaDisciplinePhase({ arenaState: arena, participantId: "chris", phase: "d2" });
    expect(arena.activeDisciplinePhase).toBe("d2");
    expect(arena.weiterBereitParticipantIds).toEqual([]);
    // Disziplin 2 und Spieltagswertung: der Host schließt ab, der Gast folgt.
    expect(browser(arena, "chris").gesperrt).toBe(false);
    expect(browser(arena, "franky").gesperrt).toBe(true);
  });

  it("während der Buchung wartet der Knopf bei beiden", () => {
    const arena = frischGestartet();
    for (const wer of ["chris", "franky"] as const) {
      expect(browser(arena, wer, raum(), true).knopf).toMatchObject({ text: "Wird gewertet …", gesperrt: true });
    }
  });

  it("Mitspieler offline: der Host geht ohne Warten weiter", () => {
    const arena = frischGestartet();
    expect(browser(arena, "chris", raum(true)).knopf).toMatchObject({ aktion: "weiter", gesperrt: false });
  });

  it("Mitspieler reagiert nicht: der Host bekommt den zweiten Knopf", () => {
    let arena = frischGestartet();
    arena = setRoomArenaParticipantWeiterBereit({ arenaState: arena, participantId: "chris", bereit: true });
    const eingabe = {
      label: "Disziplin 2",
      gesperrt: false,
      mitspieler: getRoomArenaWeiterAnsicht(raum(), arena, "chris").mitspieler,
      onBereit: () => {},
    };
    expect(weiterAnsicht(eingabe).ohneText).toBeNull();
    expect(weiterAnsicht({ ...eingabe, onOhneWarten: () => {} }).ohneText).toBe("Ohne Franky weiter");
  });

  it("Neuladen mitten in der Arena: der gespeicherte Raum-Zustand sperrt den Host nicht", () => {
    let arena = frischGestartet();
    arena = setRoomArenaParticipantWeiterBereit({ arenaState: arena, participantId: "franky", bereit: true });
    const neu = normalizeRoomArenaState(JSON.parse(JSON.stringify(arena)) as RoomArenaState);
    expect(browser(neu, "chris").gesperrt).toBe(false);
    expect(browser(neu, "chris").knopf.marken.find((marke) => marke.id === "franky")?.bereit).toBe(true);
  });

  it("Neuladen: die Seite folgt dem Raum und meldet ihm nur einen eigenen Wechsel", () => {
    const seite = readFileSync(join(process.cwd(), "app/foundation/discipline-stage/DisciplineStageArena.tsx"), "utf8");
    expect(seite).toContain("if (raumDisziplinId && darfRaumDisziplinFolgen(") // Gast wird nicht aus seinem Spiel gezogen (28.12.)
    expect(seite).toContain("setDisciplineId(raumDisziplinId);");
    expect(seite).toContain("if (!gewechselt) return;");
  });

  it("alte Bühne (kein Battle-Spiel) behält das Bereit-Tor, allein im Raum bleibt alles offen", () => {
    expect(arenaSteuerungGesperrt({ imRaum: true, istHost: true, battleArena: false, bereitTorAktiv: true })).toBe(true);
    expect(arenaSteuerungGesperrt({ imRaum: true, istHost: true, battleArena: false, bereitTorAktiv: false })).toBe(false);
    expect(arenaSteuerungGesperrt({ imRaum: false, istHost: false, battleArena: true, bereitTorAktiv: false })).toBe(false);
  });

  it("die Arena-Seite benutzt genau diese Regeln", () => {
    const seite = readFileSync(join(process.cwd(), "app/foundation/discipline-stage/DisciplineStageArena.tsx"), "utf8");
    expect(seite).toContain("const arenaGuestLocked = arenaSteuerungGesperrt({");
    expect(seite).toContain("battleArena: battleModusArena,");
    expect(seite).toContain("gesperrt: weiterKnopfGesperrt({");
  });
});
