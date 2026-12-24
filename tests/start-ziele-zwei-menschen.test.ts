/**
 * START-ZIELE ONLINE MIT ZWEI MENSCHEN (22.12., `docs/regeln/start-ziele.md`).
 *
 * Echter Raum (createRoom -> joinRoom -> startRoom mit echtem Koop-Spielstand) und die echten Routen `/api/finance/vorstand`,
 * `/api/sponsor/choose` und `/api/draft`. Belegt: die zwei sind verschieden schnell, gezogen wird erst, wenn beide fertig sind,
 * niemand bleibt haengen, und keiner kann Vereinbarung, Sponsor oder Ziele des anderen aendern.
 *
 * Die ersten beiden Faelle sind die Reihenfolge mit Sponsor VOR dem Draft (laufende Spiele, Schalter `OLY_SPONSOR_NACH_DRAFT=alt`), der dritte die neue (24.12.).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { saisonVorschauWartet, startSchritteStand } from "@/lib/board/start-schritte";
import { brecheLigaDraftAb } from "@/lib/draft/liga-draft-dienst";
import { uebernehmeFremdeTeamsVomServer } from "@/lib/foundation/fremde-teams-schutz";
import { beendeHintergrundArbeit } from "@/lib/hintergrund/hintergrund-arbeit";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { createRoom, joinRoom, setParticipantReadyState, startRoom } from "@/lib/room/room-store";
import { getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";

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

async function draftStartwahl(raum: Raum, sitz: Sitz, teamId: string) {
  const { POST } = await import("@/app/api/draft/route");
  const antwort = await POST(
    anfrage("/api/draft", {
      saveId: raum.saveId,
      roomCode: raum.roomCode,
      ...sitz,
      teamId,
      aktion: "startwahl",
      wahl: "selbst",
      erwarteteNr: raum.stand().seasonState.ligaDraft!.verlauf.length,
    }),
  );
  return { status: antwort.status, json: (await antwort.json()) as { error?: string; wartetAuf?: string[] } };
}

describe("Start-Ziele online: zwei Menschen", () => {
  const vorher = process.env.OLY_SPONSOR_NACH_DRAFT;
  beforeAll(() => {
    process.env.OLY_SPONSOR_NACH_DRAFT = "alt";
  });
  afterAll(async () => {
    if (vorher === undefined) delete process.env.OLY_SPONSOR_NACH_DRAFT;
    else process.env.OLY_SPONSOR_NACH_DRAFT = vorher;
    await beendeHintergrundArbeit();
  });

  it(
    "verschieden schnell: gezogen wird erst, wenn beide fertig sind, und keiner aendert Fremdes",
    async () => {
      const raum = await baueRaum();
      const { chris, franky, chrisTeams, frankyTeams } = raum;
      expect(chrisTeams.length).toBeGreaterThan(0);
      expect(frankyTeams.length).toBeGreaterThan(0);
      expect(raum.stand().seasonState.ligaDraft?.verlauf).toHaveLength(0);
      const ziele = JSON.stringify(raum.stand().seasonState.startZielStand);
      expect(raum.stand().seasonState.startZielStand?.teams[frankyTeams[0]!]).toBeTruthy();
      for (const teamId of [...chrisTeams, ...frankyTeams]) {
        expect(startSchritteStand(raum.stand(), teamId), teamId).toEqual({ vorstandOffen: true, sponsorOffen: true, sponsorNachDraft: false });
        // Die Saison-Vorschau wartet (24.12.), auch solange der Server den Draft-Zustand noch gar nicht angelegt hat.
        expect(saisonVorschauWartet(raum.stand(), teamId), teamId).toBe(true);
        const ohneDraft = structuredClone(raum.stand());
        delete ohneDraft.seasonState.ligaDraft;
        ohneDraft.seasonState.leagueSetupStatus = "in_progress";
        expect(saisonVorschauWartet(ohneDraft, teamId), teamId).toBe(true);
      }

      // Chris ist schnell: alles erledigt, waehrend Franky noch nichts getan hat.
      for (const teamId of chrisTeams) {
        expect((await vorstand(raum, chris, teamId)).status, teamId).toBe(200);
        expect(saisonVorschauWartet(raum.stand(), teamId), "nur Vorstand reicht nicht").toBe(true);
        expect((await sponsor(raum, chris, teamId)).status, teamId).toBe(200);
        expect(startSchritteStand(raum.stand(), teamId)).toEqual({ vorstandOffen: false, sponsorOffen: false, sponsorNachDraft: false });
        expect(saisonVorschauWartet(raum.stand(), teamId)).toBe(false);
      }

      // Chris kann weder Frankys Vereinbarung unterschreiben noch den Sponsor waehlen.
      expect((await vorstand(raum, chris, frankyTeams[0]!)).status).toBe(403);
      expect((await sponsor(raum, chris, frankyTeams[0]!)).status).toBe(403);
      expect(getTeamSponsorContract(raum.stand(), frankyTeams[0]!)).toBeFalsy();
      expect(startSchritteStand(raum.stand(), frankyTeams[0]!)).toEqual({ vorstandOffen: true, sponsorOffen: true, sponsorNachDraft: false });

      // Der Draft wartet auf Franky, erst beim Vorstand ...
      let wartet = await draftStartwahl(raum, chris, chrisTeams[0]!);
      expect(wartet.status).toBe(409);
      expect(wartet.json.error).toBe("budget_vereinbarung_fehlt");
      expect([...(wartet.json.wartetAuf ?? [])].sort()).toEqual([...frankyTeams].sort());

      // ... dann beim Sponsor.
      for (const teamId of frankyTeams) expect((await vorstand(raum, franky, teamId)).status, teamId).toBe(200);
      wartet = await draftStartwahl(raum, chris, chrisTeams[0]!);
      expect(wartet.status).toBe(409);
      expect(wartet.json.error).toBe("sponsor_wahl_fehlt");
      expect([...(wartet.json.wartetAuf ?? [])].sort()).toEqual([...frankyTeams].sort());

      for (const teamId of frankyTeams) expect((await sponsor(raum, franky, teamId)).status, teamId).toBe(200);

      // Beide fertig: der Draft nimmt Eingaben von beiden an, niemand haengt.
      expect((await draftStartwahl(raum, chris, chrisTeams[0]!)).status).toBe(200);
      expect((await draftStartwahl(raum, franky, frankyTeams[0]!)).status).toBe(200);
      // Ab Saison 2 und in Spielstaenden ohne diese Reihenfolge haelt nichts die Vorschau auf.
      const saison2 = structuredClone(raum.stand());
      saison2.season.id = "season-2";
      const altStand = structuredClone(raum.stand());
      delete altStand.seasonState.startZiele;
      delete altStand.seasonState.sponsorOffersByTeamId;
      for (const stand of [saison2, altStand]) expect(saisonVorschauWartet(stand, frankyTeams[0]!)).toBe(false);
      // Die Ziele aller Teams sind noch dieselben wie beim Anlegen.
      expect(JSON.stringify(raum.stand().seasonState.startZielStand)).toBe(ziele);
    },
    ZEITGRENZE_MS,
  );

  it(
    "ein Browser-Stand kann die festen Ziele nicht ueberschreiben",
    async () => {
      const raum = await baueRaum();
      const server = raum.stand();
      const gefaelscht = structuredClone(server);
      for (const eintrag of Object.values(gefaelscht.seasonState.startZielStand!.teams)) eintrag.rang = 40;
      const besitzer = server.seasonState.teamControlSettings?.[raum.chrisTeams[0]!]?.ownerId;
      const aus = uebernehmeFremdeTeamsVomServer(gefaelscht, server, besitzer, true);
      expect(aus.seasonState.startZielStand).toEqual(server.seasonState.startZielStand);
    },
    ZEITGRENZE_MS,
  );
});

describe("Sponsor nach dem Draft online: zwei Menschen (24.12.)", () => {
  afterAll(async () => {
    await beendeHintergrundArbeit();
  });

  it(
    "Vorstand, Draft, dann Sponsor: vorher keine Angebote, danach waehlt jeder fuer sich",
    async () => {
      const raum = await baueRaum();
      const { chris, franky, chrisTeams, frankyTeams } = raum;
      const menschen = [...chrisTeams, ...frankyTeams];
      const teams = raum.stand().teams.map((t) => t.teamId);
      expect(raum.stand().seasonState.sponsorNachDraft?.wechsel[0]?.format).toBe("neu");
      // Vor dem Draft gibt es weder Angebote noch Vertraege, auch nicht bei der KI.
      for (const teamId of teams) {
        expect(getTeamSponsorOffers(raum.stand(), teamId), teamId).toHaveLength(0);
        expect(getTeamSponsorContract(raum.stand(), teamId), teamId).toBeFalsy();
      }
      for (const teamId of menschen) expect(startSchritteStand(raum.stand(), teamId)).toEqual({ vorstandOffen: true, sponsorOffen: false, sponsorNachDraft: true });

      for (const teamId of chrisTeams) {
        expect((await vorstand(raum, chris, teamId)).status, teamId).toBe(200);
        expect(saisonVorschauWartet(raum.stand(), teamId), "nach dem Vorstand geht die Vorschau auf").toBe(false);
      }
      for (const teamId of frankyTeams) expect((await vorstand(raum, franky, teamId)).status, teamId).toBe(200);

      // Kein Sponsor noetig: der Draft nimmt sofort Eingaben an.
      expect((await draftStartwahl(raum, chris, chrisTeams[0]!)).status).toBe(200);
      expect((await draftStartwahl(raum, franky, frankyTeams[0]!)).status).toBe(200);

      // Den Draft zu Ende bringen (abbrechen laeuft durch denselben Abschluss wie der letzte Pick).
      const persistence = createPersistenceService();
      brecheLigaDraftAb({ persistence, saveId: raum.saveId });
      expect(raum.stand().seasonState.ligaDraft?.status).toBe("fertig");

      for (const teamId of teams) {
        if (menschen.includes(teamId)) {
          expect(getTeamSponsorContract(raum.stand(), teamId), teamId).toBeFalsy();
          expect(getTeamSponsorOffers(raum.stand(), teamId), teamId).toHaveLength(3);
        } else {
          expect(getTeamSponsorContract(raum.stand(), teamId), teamId).toBeTruthy();
        }
      }

      // Franky ist diesmal zuerst, Chris wartet auf niemanden.
      for (const teamId of frankyTeams) expect((await sponsor(raum, franky, teamId)).status, teamId).toBe(200);
      for (const teamId of chrisTeams) {
        expect(getTeamSponsorContract(raum.stand(), teamId)).toBeFalsy();
        expect((await sponsor(raum, chris, teamId)).status, teamId).toBe(200);
      }
    },
    ZEITGRENZE_MS,
  );
});
