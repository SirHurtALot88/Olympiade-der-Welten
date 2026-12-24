/**
 * WAS FEHLT VOR DEM DRAFT (23.12.): der Hinweis nennt die eigenen Teams mit offener Unterschrift, sonst den Mitspieler.
 * Echter Koop-Raum und die echten Routen, wie in `start-ziele-zwei-menschen.test.ts`; die Regel selbst wird nicht geaendert.
 * Geprueft mit Sponsor VOR dem Draft (`OLY_SPONSOR_NACH_DRAFT=alt`, laufende Spiele); mit der neuen Reihenfolge fehlt vor dem Draft nur das Budget.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { TeamOffenDialog } from "@/app/foundation/draft-modern/DraftHinweis";
import { anderesOffenesTeam, eigeneOffenText, startOffen, wartetAufText } from "@/app/foundation/draft-modern/start-offen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { beendeHintergrundArbeit } from "@/lib/hintergrund/hintergrund-arbeit";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { createRoom, joinRoom, setParticipantReadyState, startRoom } from "@/lib/room/room-store";
import { getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";

type Sitz = { participantId: string; seatToken: string };

const ZEITGRENZE_MS = 240_000;

function anfrage(pfad: string, koerper: Record<string, unknown>) {
  return new Request(`http://localhost${pfad}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(koerper),
  });
}

async function baueRaum() {
  resetDatabaseForTests();
  const persistence = createPersistenceService();
  const erstellt = createRoom("socket-start-a", { displayName: "Chris" });
  const roomCode = erstellt.room.roomCode;
  const beigetreten = joinRoom(roomCode, "socket-start-b", { displayName: "Franky" });
  if (!beigetreten.ok) throw new Error("Beitritt fehlgeschlagen");
  setParticipantReadyState(roomCode, erstellt.seat.seatToken, true);
  setParticipantReadyState(roomCode, beigetreten.seat.seatToken, true);
  const gestartet = startRoom(roomCode, erstellt.seat.seatToken, { persistence });
  if (!gestartet.ok) throw new Error(`startRoom: ${gestartet.error}`);
  const saveId = gestartet.room.state.multiplayerRoom.saveId!;
  const [a, b] = gestartet.room.state.roomParticipants;
  const chris: Sitz = { participantId: a!.participantId, seatToken: erstellt.seat.seatToken };
  const franky: Sitz = { participantId: b!.participantId, seatToken: beigetreten.seat.seatToken };
  const teamsVon = (sitz: Sitz) =>
    gestartet.room.state.teamOwnership
      .filter((e) => e.controllerType === "human" && e.participantId === sitz.participantId)
      .map((e) => e.teamId);
  const stand = () => persistence.getSaveById(saveId)!.gameState;
  // Der Liga-Draft wird im Hintergrund angelegt.
  for (let i = 0; i < 600 && !stand().seasonState.ligaDraft; i += 1) await new Promise((r) => setTimeout(r, 100));
  return { roomCode, saveId, chris, franky, chrisTeams: teamsVon(chris), frankyTeams: teamsVon(franky), stand };
}

type Raum = Awaited<ReturnType<typeof baueRaum>>;

async function vorstand(raum: Raum, sitz: Sitz, teamId: string) {
  const { POST } = await import("@/app/api/finance/vorstand/route");
  return POST(anfrage("/api/finance/vorstand", { saveId: raum.saveId, roomCode: raum.roomCode, ...sitz, teamId, aktion: "budget_unterschreiben", wahl: {} }));
}

async function sponsor(raum: Raum, sitz: Sitz, teamId: string) {
  const { POST } = await import("@/app/api/sponsor/choose/route");
  const angebot = getTeamSponsorOffers(raum.stand(), teamId)[0];
  if (!angebot) throw new Error(`keine Sponsor-Angebote fuer ${teamId}`);
  return POST(anfrage("/api/sponsor/choose", { saveId: raum.saveId, roomCode: raum.roomCode, ...sitz, teamId, offerId: angebot.offerId, dryRun: false }));
}

const besitzer = (gs: GameState, teamId: string) => gs.seasonState.teamControlSettings![teamId]!.ownerId;

/** Nur `bleibt` fuehrt noch ein Mensch, alle anderen Menschen-Teams die KI. */
function nurEinTeam(gs: GameState, bleibt: string): GameState {
  const kopie = structuredClone(gs);
  for (const [teamId, einstellung] of Object.entries(kopie.seasonState.teamControlSettings!)) {
    if (teamId !== bleibt && einstellung.controlMode === "manual") einstellung.controlMode = "ai";
  }
  return kopie;
}

describe("Vor dem Draft: offene Unterschriften benennen", () => {
  const vorher = process.env.OLY_SPONSOR_NACH_DRAFT;
  beforeAll(() => {
    process.env.OLY_SPONSOR_NACH_DRAFT = "alt";
  });
  afterAll(() => {
    if (vorher === undefined) delete process.env.OLY_SPONSOR_NACH_DRAFT;
    else process.env.OLY_SPONSOR_NACH_DRAFT = vorher;
  });
  afterAll(async () => {
    await beendeHintergrundArbeit();
  });

  it(
    "ein Team, mehrere eigene Teams und Warten auf den anderen Menschen",
    async () => {
      const raum = await baueRaum();
      const { chris, franky, chrisTeams, frankyTeams } = raum;
      expect(chrisTeams.length).toBeGreaterThan(1);
      const reihe = raum.stand().teams.map((t) => t.teamId).filter((id) => chrisTeams.includes(id));
      const aktiv = reihe[0]!;
      const ich = besitzer(raum.stand(), aktiv);
      const name = (teamId: string) => raum.stand().teams.find((t) => t.teamId === teamId)!.name;

      // EIN Team: es steht selbst vorne, es gibt kein anderes Ziel.
      const solo = startOffen(nurEinTeam(raum.stand(), aktiv), ich, aktiv);
      expect(solo.eigene.map((t) => t.teamId)).toEqual([aktiv]);
      expect(solo.fremde).toEqual([]);
      expect(anderesOffenesTeam(solo, aktiv)).toBeNull();
      expect(eigeneOffenText(solo)).toBe(`Noch offen bei deinen Teams: ${name(aktiv)} (Budget und Sponsor).`);

      // MEHRERE eigene: nach dem aktiven geht es zum naechsten eigenen, erst Vorstand, dann Sponsor.
      expect((await vorstand(raum, chris, aktiv)).status).toBe(200);
      let offen = startOffen(raum.stand(), ich, aktiv);
      expect(offen.eigene[0]).toMatchObject({ teamId: aktiv, fehlt: ["sponsor"] });
      expect(anderesOffenesTeam(offen, aktiv)).toBeNull();
      expect((await sponsor(raum, chris, aktiv)).status).toBe(200);
      offen = startOffen(raum.stand(), ich, aktiv);
      expect(offen.eigene.map((t) => t.teamId)).toEqual(reihe.slice(1));
      const naechstes = anderesOffenesTeam(offen, aktiv)!;
      expect(naechstes).toMatchObject({ teamId: reihe[1], fehlt: ["vorstand", "sponsor"] });
      for (const teamId of reihe.slice(1)) expect(eigeneOffenText(offen)).toContain(name(teamId));
      expect(offen.fremde.map((t) => t.teamId).sort()).toEqual([...frankyTeams].sort());

      const dialog = renderToStaticMarkup(
        createElement(TeamOffenDialog, { team: naechstes, offenText: eigeneOffenText(offen), onWeiter: () => {}, onSpaeter: () => {} }),
      );
      expect(dialog).toContain(`Weiter zu ${naechstes.name.replace(/&/g, "&amp;").replace(/'/g, "&#x27;")}: Vorstand`);

      // ANDERER MENSCH: bei mir fehlt nichts mehr, der Hinweis nennt ihn und seine Teams.
      for (const teamId of reihe.slice(1)) {
        expect((await vorstand(raum, chris, teamId)).status, teamId).toBe(200);
        expect((await sponsor(raum, chris, teamId)).status, teamId).toBe(200);
      }
      offen = startOffen(raum.stand(), ich, aktiv);
      expect(offen.eigene).toEqual([]);
      expect(wartetAufText(offen)).toContain("Der Draft wartet auf Franky: ");
      for (const teamId of frankyTeams) expect(wartetAufText(offen)).toContain(name(teamId));

      for (const teamId of frankyTeams) {
        expect((await vorstand(raum, franky, teamId)).status, teamId).toBe(200);
        expect((await sponsor(raum, franky, teamId)).status, teamId).toBe(200);
      }
      expect(startOffen(raum.stand(), ich, aktiv)).toEqual({ eigene: [], fremde: [] });
    },
    ZEITGRENZE_MS,
  );
});
