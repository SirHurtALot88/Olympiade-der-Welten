"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { KlubRaster, Pinsel, type KlubKachel } from "@/app/start-modern/KlubRaster";
import { RegelstandListe } from "@/app/start-modern/RegelstandListe";
import { StartRahmen } from "@/app/start-modern/StartRahmen";
import { useMeineRaeume } from "@/app/start-modern/use-meine-raeume";
import { klubKlick, type KlubBesitz, type Wer } from "@/app/start-modern/start-modern-model";
import olyTeams from "@/data/generated/oly-teams.json";
import type { Regelstand } from "@/lib/game/neues-spiel-regelstand";

import {
  MAX_TEAMS_PER_HUMAN_PARTICIPANT,
  ONLINE_ROOM_TEAM_IDS,
  ROOM_OWNERSHIP_PRESET_IDS,
  isRoomMatchdayInProgress,
  resolveFrankyParticipant,
  resolveRamonaParticipant,
  resolveRoomParticipantActiveOwnerId,
} from "@/lib/room/online-room-model";
import { describeRoomFlowButton, isSandboxRoomSave } from "@/lib/room/room-flow-controller";
import { emitRoomFlowButtonAction } from "@/lib/room/room-flow-socket-actions";
import {
  GESPEICHERTER_SITZPLATZ_UNGUELTIG_MELDUNG,
  RAUM_EXISTIERT_NICHT_MEHR_MELDUNG,
  RAUM_NICHT_GEFUNDEN_MELDUNG,
  RAUM_VOLL_MELDUNG,
} from "@/lib/room/room-session-fehler";
import { standTextFuer, standUeberschrift, standWarteText } from "@/lib/room/spieltag-stand";
import { useRaumSpieltagStand } from "@/lib/room/use-raum-spieltag-stand";
import { SocketProvider, useSocket } from "@/lib/socket/socket-context";
import type { RoomErrorPayload, RoomJoinedPayload, RoomOwnershipPreset } from "@/types/events";
import type { OlyRoomState } from "@/types/game";

// Stufe 1 (docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md): frueher hier UND in
// `online-room-model.ts:MAX_TEAMS_PER_HUMAN_PARTICIPANT` als zwei getrennte Konstanten gepflegt --
// eine zweite Quelle fuer dieselbe Groesse. Jetzt nur noch der Import oben.
const MAX_TEAMS_PER_HUMAN = MAX_TEAMS_PER_HUMAN_PARTICIPANT;
type TeamAssignmentTarget = "chris" | "franky" | "ramona" | "ai";

// PAKET 2 (docs/MULTIPLAYER_MODI_1V1_2V2_PLAN.md, E3): siehe Kommentar an der gleichnamigen Liste
// in app/HomePageClient.tsx -- dieselbe Quelle (`ROOM_OWNERSHIP_PRESET_IDS`), eigene Beschriftung.
const PRESET_LABELS: Record<RoomOwnershipPreset, string> = {
  chris_1_rest_ai: "1 Team Chris, Rest KI",
  chris_2_rest_ai: "2 Teams Chris, Rest KI",
  chris_4_rest_ai: "4 Teams Chris, Rest KI",
  chris_4_franky_4_rest_ai: "4 Teams Chris + 4 Teams Franky, Rest KI",
  chris_1_franky_1_rest_ai: "1 Team Chris + 1 Team Franky, Rest KI",
  chris_2_franky_2_rest_ai: "2 Teams Chris + 2 Teams Franky, Rest KI",
};

/** Zu dritt gilt dieselbe Zahl fuer alle. */
const PRESET_LABELS_ZU_DRITT: Partial<Record<RoomOwnershipPreset, string>> = {
  chris_4_franky_4_rest_ai: "4 Teams je Mensch, Rest KI",
  chris_1_franky_1_rest_ai: "1 Team je Mensch, Rest KI",
  chris_2_franky_2_rest_ai: "2 Teams je Mensch, Rest KI",
};

/** Teams je Sitz je Preset (Host, Mitspieler). */
const PRESET_TEAMS: Record<RoomOwnershipPreset, [number, number]> = {
  chris_1_rest_ai: [1, 0],
  chris_2_rest_ai: [2, 0],
  chris_4_rest_ai: [4, 0],
  chris_4_franky_4_rest_ai: [4, 4],
  chris_1_franky_1_rest_ai: [1, 1],
  chris_2_franky_2_rest_ai: [2, 2],
};

/** `gaeste`: Teamzahl je anwesendem Gast (leer, solange keiner da ist). */
function geltendeAufteilung(chris: number, gaeste: number[], angelegtMit: RoomOwnershipPreset | null): RoomOwnershipPreset | null {
  const passt = (preset: RoomOwnershipPreset) => PRESET_TEAMS[preset][0] === chris && gaeste.every((anzahl) => PRESET_TEAMS[preset][1] === anzahl);
  if (angelegtMit && passt(angelegtMit)) return angelegtMit;
  if (gaeste.length === 0) return null;
  return ROOM_OWNERSHIP_PRESET_IDS.find(passt) ?? null;
}

function roomStorageKey(roomCode: string) {
  return `oly-seat:${roomCode.toUpperCase()}`;
}

function connectionLabel(connected: boolean) {
  return connected ? "Verbunden" : "Verbinde ...";
}

function readyLabel(readyState: string) {
  if (readyState === "ready") return "Bereit";
  if (readyState === "waiting") return "Wartet";
  return "Nicht bereit";
}

// Stufe 1.1 (docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md): "Der Link ist die Einladung" -- kopiert wurde bislang nur der nackte Code, der fuer
// sich genommen niemanden ins Spiel bringt (die Startseite verlangt zusaetzlich einen Anzeigenamen). Diese Seite (`/room/CODE`) nimmt
// selbst neue Gaeste per Beitritts-Maske auf (siehe `needsJoin` im `RoomScreen` unten) -- der kopierte Link fuehrt also direkt zum Ziel.
function CopyButton({ text, label, fertig }: { text: string; label: string; fertig: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      className="sm-btn sm-klein"
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          /* Clipboard kann in manchen Umgebungen fehlen - kein hartes Fehlverhalten. */
        }
      }}
    >
      {copied ? fertig : label}
    </button>
  );
}

// Stufe 1.1 (docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md): exakte Texte aus `joinRoom`
// (lib/room/room-store.ts), damit die Beitritts-Maske einen abgelehnten Beitritt als
// ENDGUELTIG erkennt (Raum voll/nicht gefunden) statt als etwas, das ein erneuter Klick loest.
//
// Befund F6 (Aufgabe #44): das waren bis eben drei handkopierte Zeichenketten neben denen in
// `room-store.ts` — zwei Quellen fuer denselben Text. Jetzt kommen sie aus `room-session-fehler.ts`,
// aus dem auch `room-store.ts` sie zurueckgibt.
const ROOM_FULL_MESSAGE = RAUM_VOLL_MELDUNG;
const ROOM_NOT_FOUND_MESSAGE = RAUM_NICHT_GEFUNDEN_MELDUNG;
// F1 (Notausfahrt-Korrektur, docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md): exakter Text aus `rejoinRoom`
// (room-store.ts) -- wer NOCH ein gespeichertes Sitzplatz-Token hat, versucht beim Verbinden immer
// zuerst `rejoinRoom`, nicht `joinRoom` (siehe `handleConnect` unten). Vorher fehlte fuer diesen
// Fehlerfall jede Behandlung: die Seite blieb bei "Raum wird geladen ..." haengen, obwohl der Raum
// laengst weg war (verwaist + ersetzt, oder verfallen) -- eine Sackgasse ohne jeden Hinweis, wie
// es weitergeht.
const ROOM_GONE_AFTER_REJOIN_MESSAGE = RAUM_EXISTIERT_NICHT_MEHR_MELDUNG;

function RoomScreen({ roomCode }: { roomCode: string }) {
  const socket = useSocket();
  const router = useRouter();
  const [state, setState] = useState<OlyRoomState | null>(null);
  const [participantId, setParticipantId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(() => socket.connected);
  // Stufe 1.1: wer `/room/CODE` ohne gespeicherten Sitzplatz oeffnet (der Einladungslink-Fall),
  // bekommt hier eine Beitritts-Maske statt der frueheren Sackgasse ("Bitte ueber die Startseite
  // beitreten"). `joinBlocked` haelt fest, wenn der Beitritt ENDGUELTIG abgelehnt wurde (Raum
  // voll/nicht mehr da) -- dann macht ein erneuter Versuch keinen Sinn, die Maske verschwindet.
  const [needsJoin, setNeedsJoin] = useState(false);
  const [joinDisplayName, setJoinDisplayName] = useState("Franky");
  const [joinBlocked, setJoinBlocked] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  // Der gespeicherte Platz wurde auf einem anderen Geraet uebernommen (23.12.): Beitritts-Maske statt ewigem Laden.
  const [platzVerloren, setPlatzVerloren] = useState(false);
  // Gehoert dem angemeldeten Zugang hier schon ein Platz? Dann holt „Beitreten“ ihn zurueck.
  const eigenerPlatz = useMeineRaeume().some((raum) => raum.roomCode === roomCode.toUpperCase());

  useEffect(() => {
    function handleConnect() {
      setIsConnected(true);
      const seatToken = localStorage.getItem(roomStorageKey(roomCode));
      if (seatToken) {
        socket.emit("rejoinRoom", { roomCode, seatToken });
      } else {
        setNeedsJoin(true);
      }
    }

    function handleDisconnect() {
      setIsConnected(false);
    }

    function handleJoined(payload: RoomJoinedPayload) {
      if (payload.roomCode !== roomCode.toUpperCase()) {
        return;
      }

      localStorage.setItem(roomStorageKey(payload.roomCode), payload.seatToken);
      setParticipantId(payload.participantId);
      setState(payload.state);
      setError(null);
      setNeedsJoin(false);
      setPlatzVerloren(false);
      setIsJoining(false);
    }

    function handleRoomState(nextState: OlyRoomState) {
      if (nextState.roomCode !== roomCode.toUpperCase()) {
        return;
      }

      setState(nextState);
    }

    function handleError(payload: RoomErrorPayload) {
      if (payload.roomCode && payload.roomCode !== roomCode.toUpperCase()) {
        return;
      }

      setIsJoining(false);
      if (payload.message === GESPEICHERTER_SITZPLATZ_UNGUELTIG_MELDUNG) {
        localStorage.removeItem(roomStorageKey(roomCode));
        setState(null);
        setParticipantId(null);
        setPlatzVerloren(true);
        setNeedsJoin(true);
        return;
      }
      setError(payload.message);
      // Diese drei Texte kommen ausschliesslich aus `joinRoom`/`rejoinRoom`s eigenen Ablehnungen
      // (Raum voll / nicht gefunden / nicht mehr vorhanden) -- ein erneuter Versuch (mit einem
      // anderen Namen, oder einfach nochmal) wuerde am selben Ergebnis scheitern, die Maske macht
      // das deshalb sichtbar statt es erneut anzubieten. `ROOM_GONE_AFTER_REJOIN_MESSAGE` kommt vom
      // AUTOMATISCHEN `rejoinRoom`-Versuch beim Verbinden (kein Klick noetig) -- ohne diesen Zweig
      // blieb die Seite bei einem laengst verwaisten/verfallenen Raum stumm bei "Raum wird
      // geladen ...", siehe Kommentar an der Konstante.
      if (
        payload.message === ROOM_FULL_MESSAGE ||
        payload.message === ROOM_NOT_FOUND_MESSAGE ||
        payload.message === ROOM_GONE_AFTER_REJOIN_MESSAGE
      ) {
        setJoinBlocked(payload.message);
      }
    }

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("roomJoined", handleJoined);
    socket.on("roomState", handleRoomState);
    socket.on("roomError", handleError);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("roomJoined", handleJoined);
      socket.off("roomState", handleRoomState);
      socket.off("roomError", handleError);
    };
  }, [roomCode, socket]);

  const currentParticipant = state?.roomParticipants.find((participant) => participant.participantId === participantId) ?? null;
  const isHost = currentParticipant?.role === "host";
  const seatToken = typeof window !== "undefined" ? localStorage.getItem(roomStorageKey(roomCode)) : null;
  const roomFlowButton = state ? describeRoomFlowButton({ state, participantId }) : null;
  const aiTeamCount = state?.teamOwnership.filter((entry) => entry.controllerType === "ai").length ?? 0;
  // Nach dem Spielstart zaehlt der echte Stand des Spieltags, die Bereit-Schritte gelten nur noch in der Lobby (23.12.).
  const stand = useRaumSpieltagStand(roomCode.toUpperCase(), participantId ? seatToken : null, state);
  const eigenerStand = stand?.teilnehmer.find((entry) => entry.participantId === participantId) ?? null;
  const spielZiel =
    stand?.art === "aufstellen" && eigenerStand && eigenerStand.abgegeben < eigenerStand.teams
      ? "lineup"
      : stand?.art === "alle_abgegeben"
        ? "matchdayArena"
        : "home";

  function buildFoundationHref(view: string, teamId?: string | null) {
    const params = new URLSearchParams({
      view,
      team: teamId ?? currentParticipant?.controlledTeamIds[0] ?? "A-A",
    });
    if (state && currentParticipant && seatToken) {
      params.set("roomCode", roomCode.toUpperCase());
      params.set("participantId", currentParticipant.participantId);
      params.set("userId", currentParticipant.userId);
      params.set("seatToken", seatToken);
      params.set("saveId", state.multiplayerRoom.saveId);
      // BEFUND (siehe Auftrag): `userId` ist ohne Login ein zufaelliger `user-<uuid>`-String und
      // stimmt mit keinem `teamControlSettings[...].ownerId` im Spielstand ueberein — Frankys
      // Browser fiel dadurch im Foundation-Client auf den lokalen Standard (Chris) zurueck. Diese
      // eigene `ownerId`, aus SERVER-VERGEBENER Sitzrolle und Gastplatz abgeleitet, ist die Groesse, die
      // dort tatsaechlich gebraucht wird (siehe Kommentar an `resolveRoomParticipantActiveOwnerId`).
      const ownerId = resolveRoomParticipantActiveOwnerId(currentParticipant);
      if (ownerId) {
        params.set("ownerId", ownerId);
      }
    }
    return `/foundation?${params.toString()}`;
  }

  const foundationHref = buildFoundationHref(spielZiel);

  const primaryCtaLabel = state?.multiplayerRoom.status === "lobby" ? "Zum Spieltag" : "Ins Spiel";

  const isLobby = state?.multiplayerRoom.status === "lobby";
  // Stufe 1.3 (docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md): der Host darf Teams auch NACH dem Start
  // umverteilen, aber nur zwischen zwei Spieltagen -- siehe `isRoomMatchdayInProgress` fuer die
  // genaue Grenze. In der Lobby ist das immer "kein Spieltag laeuft", das Panel bleibt dort also
  // wie bisher sichtbar.
  const matchdayInProgress = state ? isRoomMatchdayInProgress(state) : false;
  const canReassignTeams = isHost && !matchdayInProgress;
  // A real (non-sandbox) save already bound to the room means "Spiel starten" continues it
  // rather than creating a fresh one - surface that to the host in the lobby.
  const hasExistingRealSave = Boolean(state && !isSandboxRoomSave(state.multiplayerRoom.saveId));
  // In the lobby the host's start action still creates/binds the real save, so relabel the
  // generic flow CTA to the clearer "Spiel starten".
  const roomFlowButtonLabel =
    isLobby && roomFlowButton?.isHostAction && roomFlowButton?.canClick ? "Spiel starten" : roomFlowButton?.label ?? "Lädt ...";

  // Mirrors the server-side host/Franky resolution in buildExplicitTeamOwnership /
  // buildOwnershipForPreset (resolveFrankyParticipant: Sitzrolle statt Namens-Regex) so the
  // picker shows exactly who a click would assign teams to.
  const chrisParticipant = state?.roomParticipants.find((participant) => participant.role === "host") ?? null;
  const frankyParticipant = state ? resolveFrankyParticipant(state.roomParticipants) : null;
  const chrisDisplayName = chrisParticipant?.displayName ?? "Chris";
  const frankyDisplayName = frankyParticipant?.displayName ?? "Franky";
  const ramonaParticipant = state ? resolveRamonaParticipant(state.roomParticipants) : null;
  const ramonaDisplayName = ramonaParticipant?.displayName ?? "Ramona";
  const namen = { chris: chrisDisplayName, franky: frankyDisplayName, ramona: ramonaDisplayName };

  const teamAssignment: Record<string, TeamAssignmentTarget> = {};
  if (state) {
    for (const entry of state.teamOwnership) {
      if (entry.controllerType === "human" && chrisParticipant && entry.participantId === chrisParticipant.participantId) {
        teamAssignment[entry.teamId] = "chris";
      } else if (entry.controllerType === "human" && frankyParticipant && entry.participantId === frankyParticipant.participantId) {
        teamAssignment[entry.teamId] = "franky";
      } else if (entry.controllerType === "human" && ramonaParticipant && entry.participantId === ramonaParticipant.participantId) {
        teamAssignment[entry.teamId] = "ramona";
      } else {
        teamAssignment[entry.teamId] = "ai";
      }
    }
  }
  // Teams des Raums: die Besitzliste des Servers (Liga-Format 40: 40 Teams), vor dem ersten Stand die 32 bisherigen.
  const raumTeamIds: readonly string[] = state && state.teamOwnership.length > 0 ? state.teamOwnership.map((entry) => entry.teamId) : ONLINE_ROOM_TEAM_IDS;
  const raumTeamAnzahl = raumTeamIds.length;
  const pickerChrisTeamIds = raumTeamIds.filter((teamId) => teamAssignment[teamId] === "chris");
  const pickerFrankyTeamIds = raumTeamIds.filter((teamId) => teamAssignment[teamId] === "franky");
  const pickerRamonaTeamIds = raumTeamIds.filter((teamId) => teamAssignment[teamId] === "ramona");
  const anwesendeGaeste = [
    ...(frankyParticipant ? [{ wer: "franky" as const, name: frankyDisplayName, teams: pickerFrankyTeamIds.length }] : []),
    ...(ramonaParticipant ? [{ wer: "ramona" as const, name: ramonaDisplayName, teams: pickerRamonaTeamIds.length }] : []),
  ];
  const presetOptionen = ROOM_OWNERSHIP_PRESET_IDS.map((value) => ({
    value,
    label: (ramonaParticipant ? PRESET_LABELS_ZU_DRITT[value] : undefined) ?? PRESET_LABELS[value],
  }));
  // Die Auswahl zeigt die geltende Aufteilung, nicht einen festen Vorschlag (23.12.). Solange der Mitspieler fehlt, sind seine
  // Teams noch nicht vergeben, dann zaehlt das Preset des Raums.
  const geltendesPreset = geltendeAufteilung(
    pickerChrisTeamIds.length,
    anwesendeGaeste.map((gast) => gast.teams),
    state?.multiplayerRoom.createdWithPreset ?? null,
  );

  function assignTeam(teamId: string, target: TeamAssignmentTarget) {
    if (!seatToken) return;
    const nextChris = new Set(pickerChrisTeamIds);
    const nextFranky = new Set(pickerFrankyTeamIds);
    const nextRamona = new Set(pickerRamonaTeamIds);
    nextChris.delete(teamId);
    nextFranky.delete(teamId);
    nextRamona.delete(teamId);
    if (target === "chris") nextChris.add(teamId);
    if (target === "franky") nextFranky.add(teamId);
    if (target === "ramona") nextRamona.add(teamId);
    socket.emit("setTeamSelection", {
      roomCode: roomCode.toUpperCase(),
      seatToken,
      chrisTeamIds: Array.from(nextChris),
      frankyTeamIds: Array.from(nextFranky),
      ramonaTeamIds: Array.from(nextRamona),
    });
  }

  // Regelstand eines frischen Raum-Spiels (Mockup "Regelstand, gilt auch im Online-Raum"): derselbe Trockenlauf wie beim Anlegen, mit dem
  // Preset und Modus, mit denen `startRoom` den Spielstand baut (online_4v4, Manager Mode). Nur lesen, nur ohne vorhandenen Spielstand.
  const [regelstand, setRegelstand] = useState<Regelstand | null>(null);
  // Teams des frischen Raum-Spiels aus demselben Trockenlauf (Liga-Format 40: 40 statt 32 Teams); bis dahin die 32 bisherigen.
  const [vorschauTeams, setVorschauTeams] = useState<Array<{ teamId: string; name: string; budget: number; startkasse?: number }> | null>(null);
  const [pinsel, setPinsel] = useState<Wer>("chris");
  const [hinweisRaum, setHinweisRaum] = useState<string | null>(null);
  const frischerRaumSave = state != null && isSandboxRoomSave(state.multiplayerRoom.saveId);
  useEffect(() => {
    // 23.12.: auch ein Raum mit vorhandenem Spielstand braucht die Vorschau, sobald er mehr als die 32 bisherigen Klubs hat,
    // sonst fehlen die acht neuen in der Zuordnung („32 Klubs“ bei 40 Teams).
    const fehlenKlubs = !vorschauTeams && raumTeamAnzahl > ONLINE_ROOM_TEAM_IDS.length;
    if (frischerRaumSave ? regelstand : !fehlenKlubs) return undefined;
    let cancelled = false;
    fetch("/api/new-game", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ presetId: "online_4v4", gameMode: "battle", dryRun: true }),
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { preview?: { regelstand?: Regelstand; teams?: Array<{ teamId: string; name: string; budget: number; startkasse?: number }> } } | null) => {
        if (!cancelled && payload?.preview?.teams?.length) setVorschauTeams(payload.preview.teams);
        // Der Regelstand beschreibt ein NEUES Spiel; fuer einen vorhandenen Spielstand gilt er nicht.
        if (!cancelled && frischerRaumSave && payload?.preview?.regelstand) setRegelstand(payload.preview.regelstand);
      })
      .catch(() => {
        /* Der Regelstand ist nur Anzeige. */
      });
    return () => {
      cancelled = true;
    };
  }, [frischerRaumSave, regelstand, raumTeamAnzahl, vorschauTeams]);
  const raumKlubs: KlubKachel[] = useMemo(
    () =>
      (vorschauTeams ?? (olyTeams as Array<{ teamId: string; name: string; budget: number; startkasse?: number }>).filter((t) => (ONLINE_ROOM_TEAM_IDS as readonly string[]).includes(t.teamId)))
        .map((t) => ({ teamId: t.teamId, name: t.name, budget: t.budget, startkasse: t.startkasse ?? t.budget }))
        .sort((a, b) => b.budget - a.budget || a.teamId.localeCompare(b.teamId)),
    [vorschauTeams],
  );
  const raumKlubsSortiert = raumKlubs;

  const rahmenTitel = {
    h1: "Warteraum",
    sub:
      state && state.multiplayerRoom.status !== "lobby" ? (
        <>Das Spiel läuft. Hier siehst du, wer abgegeben hat, und kommst zurück ins Spiel.</>
      ) : (
        <>Teile den Raum-Code. Sobald alle bereit sind, geht es gemeinsam ins Spiel.</>
      ),
  };

  const verbindungTag = (
    <span className={`sm-tag ${isConnected ? "sm-g" : "sm-a"}`} data-testid="room-connection">
      {connectionLabel(isConnected)}
    </span>
  );

  const besitzKarte: KlubBesitz = Object.fromEntries(
    raumTeamIds.map((teamId) => [teamId, (teamAssignment[teamId] === "ai" ? "ki" : (teamAssignment[teamId] ?? "ki")) as Wer]),
  );
  const pinselWer: Wer[] = ["chris", ...anwesendeGaeste.map((gast) => gast.wer), "ki"];
  const wirksamerPinsel: Wer = pinselWer.includes(pinsel) ? pinsel : "chris";

  function klubKlickImRaum(teamId: string) {
    if (!canReassignTeams) return;
    const { grund, besitz } = klubKlick(besitzKarte, teamId, wirksamerPinsel, MAX_TEAMS_PER_HUMAN);
    if (grund) {
      setHinweisRaum(grund);
      return;
    }
    setHinweisRaum(null);
    const neu = besitz[teamId] ?? "ki";
    assignTeam(teamId, neu === "ki" ? "ai" : neu);
  }

  const meldung = error ? { text: error, art: "w" as const } : hinweisRaum ? { text: hinweisRaum, art: "a" as const } : null;

  return (
    <StartRahmen
      ansicht="raum"
      titel={rahmenTitel}
      anmeldeName={null}
      onAnsicht={(a) => router.push(a === "start" ? "/" : `/?v=${a}`)}
      meldung={meldung}
    >
      {state ? (
        <div className="sm-sicht sm-an sm-s-raum">
          <div className="sm-sp" style={{ gridTemplateRows: "auto minmax(0, 1fr)" }}>
            <section className="sm-pan">
              <header>
                <h2>Raum-Code</h2>
                <small>mit den Mitspielern teilen</small>
                <div className="sm-re">{verbindungTag}</div>
              </header>
              <div className="sm-in">
                <div className="sm-code sm-t oly-room-code-pill" data-testid="room-code-pill">
                  <strong>{roomCode.toUpperCase()}</strong>
                </div>
                <div className="sm-wz sm-oben">
                  <CopyButton text={roomCode.toUpperCase()} label="Code kopieren" fertig="Code kopiert" />
                  <CopyButton text={`${typeof window !== "undefined" ? window.location.origin : ""}/room/${roomCode.toUpperCase()}`} label="Einladungslink kopieren" fertig="Kopiert!" />
                  <Link className="sm-btn sm-klein sm-rot" href="/">
                    Raum verlassen
                  </Link>
                </div>
              </div>
            </section>
            <section className="sm-pan">
              <header>
                <h2>Mitspieler</h2>
                <small>{isLobby ? "wer ist im Raum, wer ist bereit" : "wer ist im Raum"}</small>
              </header>
              <div className="sm-in sm-tabelle">
                <table>
                  <thead>
                    <tr>
                      <th className="sm-fix">Spieler</th>
                      <th className="sm-fix">Rolle</th>
                      <th className="sm-fix sm-z">Teams</th>
                      <th className="sm-fix">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.roomParticipants.map((participant) => (
                      <tr key={participant.participantId}>
                        <td data-testid="room-participant-name">
                          <span className="sm-nm">{participant.displayName}</span>
                        </td>
                        <td>{participant.role === "host" ? "Host" : participant.role === "spectator" ? "Zuschauer" : "Mitspieler"}</td>
                        <td className="sm-z sm-t" title={participant.controlledTeamIds.join(", ")}>
                          {participant.controlledTeamIds.length || "—"}
                        </td>
                        <td>
                          {isLobby ? (
                            <span className={`sm-tag ${participant.readyState === "ready" ? "sm-g" : "sm-a"}`}>
                              {readyLabel(participant.readyState)}
                              {participant.connectionStatus === "offline" ? " · offline" : ""}
                            </span>
                          ) : (
                            <span className={`sm-tag ${participant.connectionStatus === "offline" ? "sm-a" : "sm-g"}`}>
                              {participant.connectionStatus === "offline" ? "getrennt" : "verbunden"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {aiTeamCount > 0 ? (
                      <tr>
                        <td>
                          <span className="sm-nm sm-leise">KI</span>
                        </td>
                        <td className="sm-leise">automatisch</td>
                        <td className="sm-z sm-t">{aiTeamCount}</td>
                        <td>
                          <span className="sm-tag sm-g">spielt mit</span>
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
                <div className="sm-wz sm-unten">
                  {isLobby ? (
                    <button
                      className="sm-btn"
                      type="button"
                      disabled={!seatToken}
                      onClick={() => {
                        if (!seatToken) return;
                        socket.emit("setReadyState", {
                          roomCode: roomCode.toUpperCase(),
                          seatToken,
                          ready: currentParticipant?.readyState !== "ready",
                        });
                      }}
                    >
                      {currentParticipant?.readyState === "ready" ? "Bereit ✓" : "Bereit melden"}
                    </button>
                  ) : null}
                  {isHost ? (
                    /**
                     * DAS ENDE EINES RAUMS WAR NICHT VORGESEHEN. `closeRoom` gibt es serverseitig
                     * vollstaendig (Host-Pruefung, Ablage, Save-Schutz) — nur fuehrte kein Weg dorthin.
                     * Folge: der Spielstand blieb bis zum Sieben-Tage-Verfall raumgebunden und damit fuer
                     * die Admin-Werkzeuge gesperrt, auch wenn laengst niemand mehr im Raum war. Die
                     * Messung dazu steht am Socket-Handler (lib/socket/server.ts).
                     *
                     * Rueckfrage davor, weil der Klick fuer BEIDE gilt und nicht zurueckzunehmen ist —
                     * derselbe Grund, aus dem der Raum sich nicht selbst nach einer geratenen Frist
                     * schliesst.
                     */
                    <button
                      className="sm-btn sm-rot"
                      type="button"
                      disabled={!seatToken}
                      onClick={() => {
                        if (!seatToken) return;
                        const sicher = window.confirm(
                          "Raum wirklich beenden? Der Raum verschwindet für alle Spieler. " +
                            "Der Spielstand bleibt erhalten und ist danach wieder ein normaler Solo-Spielstand.",
                        );
                        if (!sicher) return;
                        socket.emit("closeRoom", { roomCode: roomCode.toUpperCase(), seatToken });
                      }}
                    >
                      Raum beenden
                    </button>
                  ) : null}
                </div>
              </div>
            </section>
          </div>

          <section className="sm-pan sm-klubpan">
            <header>
              <h2>Teams verteilen</h2>
              <small>
                {isHost && matchdayInProgress
                  ? "Gesperrt, solange ein Spieltag läuft. Zwischen zwei Spieltagen kannst du wieder umverteilen."
                  : canReassignTeams
                    ? isLobby
                      ? `Nur der Host · max. ${MAX_TEAMS_PER_HUMAN} je Person`
                      : `Zwischen Spieltagen · max. ${MAX_TEAMS_PER_HUMAN} je Person`
                    : "Der Host legt fest, wer welche Teams übernimmt."}
              </small>
              {canReassignTeams ? (
                <div className="sm-re">
                  <select
                    className="sm-fd sm-preset"
                    title="Schnellauswahl (Preset)"
                    onChange={(event) => {
                      if (!seatToken) return;
                      socket.emit("applyRoomPreset", {
                        roomCode: roomCode.toUpperCase(),
                        seatToken,
                        preset: event.target.value as RoomOwnershipPreset,
                      });
                    }}
                    value={geltendesPreset ?? ""}
                  >
                    {geltendesPreset ? null : (
                      <option value="" disabled>
                        Eigene Auswahl
                      </option>
                    )}
                    {presetOptionen.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <Pinsel aktuell={wirksamerPinsel} onWahl={setPinsel} wer={pinselWer} namen={namen} />
                </div>
              ) : null}
            </header>
            <div className="sm-in sm-klubin" data-testid="team-selection-picker">
              <div className="sm-meta">
                <span className={`sm-tag ${pickerChrisTeamIds.length >= MAX_TEAMS_PER_HUMAN ? "sm-a" : "sm-g"}`}>
                  {chrisDisplayName}: {pickerChrisTeamIds.length}/{MAX_TEAMS_PER_HUMAN} Teams
                </span>
                {anwesendeGaeste.map((gast) => (
                  <span key={gast.wer} className={`sm-tag ${gast.teams >= MAX_TEAMS_PER_HUMAN ? "sm-a" : "sm-g"}`}>
                    {gast.name}: {gast.teams}/{MAX_TEAMS_PER_HUMAN} Teams
                  </span>
                ))}
                {frankyParticipant ? null : <span className="sm-tag sm-a">Franky ist noch nicht im Raum</span>}
                {ramonaParticipant ? null : <span className="sm-tag">Ramona ist nicht im Raum</span>}
              </div>
              <KlubRaster
                klubs={raumKlubsSortiert}
                besitz={besitzKarte}
                liga={null}
                gesperrt={!canReassignTeams || !seatToken}
                ohneStartkasse
                namen={namen}
                onKlick={klubKlickImRaum}
              />
            </div>
          </section>

          <div className="sm-sp" style={{ gridTemplateRows: "auto minmax(0, 1fr)" }}>
            <section className="sm-pan" data-testid="room-flow-controller">
              {/* „Warten auf Chris, Franky und Ramona“ ist zu dritt breiter als die Zeile: dann bricht die Marke um. */}
              <header style={{ flexWrap: "wrap" }}>
                <h2>Spielstand</h2>
                <small>{isLobby ? "Raum bereit machen" : stand ? standUeberschrift(stand) : "wird gelesen"}</small>
                <div className="sm-re">
                  {isLobby ? (
                    <span className={`sm-tag ${state.roomFlowState.canHostAdvance ? "sm-g" : "sm-a"}`}>{state.roomFlowState.canHostAdvance ? "Bereit" : "Wartet"}</span>
                  ) : stand && stand.art !== "keiner" ? (
                    <span className={`sm-tag ${stand.art === "alle_abgegeben" ? "sm-g" : "sm-a"}`} data-testid="room-stand-warten">
                      {standWarteText(stand)}
                    </span>
                  ) : null}
                </div>
              </header>
              <div className="sm-in">
                {!isLobby && stand && stand.art !== "keiner" ? (
                  <div className="sm-wz" data-testid="room-stand-abgaben">
                    {stand.teilnehmer.map((entry) => (
                      <span key={entry.participantId} className={`sm-tag ${entry.abgegeben >= entry.teams ? "sm-g" : "sm-a"}`}>
                        {entry.name}: {standTextFuer(entry)}
                      </span>
                    ))}
                  </div>
                ) : null}
                {isHost && isLobby ? (
                  <p className="sm-leise sm-raumtext">
                    {hasExistingRealSave
                      ? "Für diesen Raum existiert bereits ein Spielstand. Mit „Spiel starten“ wird der bestehende Spielstand fortgesetzt."
                      : "Mit „Spiel starten“ wird ein frischer Spielstand mit genau den gewählten Teams erstellt und allen Spielern im Raum zugewiesen. Wer mitspielen will, sollte vorher beitreten."}
                  </p>
                ) : null}
                <div className="sm-wz foundation-flow-actions">
                  {isLobby ? (
                    <>
                    <button
                      className={`sm-btn sm-haupt foundation-flow-button${roomFlowButton?.status === "waiting_for_player" ? " is-blocked" : ""}`}
                      type="button"
                      disabled={!seatToken || !roomFlowButton?.canClick}
                      onClick={() => {
                        if (!seatToken || !roomFlowButton) return;
                        // Welches Socket-Event ein Klick sendet, entscheidet `roomFlowButton.action`
                        // (typisiert, von `describeRoomFlowButton` gesetzt) — NICHT mehr ein
                        // String-Vergleich auf `label`. Ein Vergleich auf die Beschriftung brach
                        // lautlos, sobald jemand nur den Text aenderte (siehe Commit-Historie);
                        // `action` ist von `label` unabhaengig und dafuer typsicher verdrahtet.
                        emitRoomFlowButtonAction({
                          action: roomFlowButton.action,
                          roomCode: roomCode.toUpperCase(),
                          seatToken,
                          toggleReadyTo: currentParticipant?.readyState !== "ready",
                        });
                      }}
                    >
                      {roomFlowButtonLabel}
                    </button>
                      {/* Do NOT navigate while still in the lobby: the room save is only bound the moment the host presses
                          "Spiel starten". Entering now would carry the stale sandbox saveId, so keep the CTA inert until then. */}
                      <button type="button" className="sm-btn oly-primary-cta" disabled title="Erst nach dem Spielstart verfügbar">
                        {primaryCtaLabel}
                      </button>
                    </>
                  ) : (
                    <Link className="sm-btn sm-haupt oly-primary-cta" href={foundationHref}>
                      {primaryCtaLabel}
                    </Link>
                  )}
                </div>
                <p className="sm-leise sm-raumtext sm-klein-text">
                  {isLobby
                    ? `„${primaryCtaLabel}“ wird erst nach dem Spielstart frei.`
                    : "Jeder stellt seine Teams auf und gibt ab. Danach geht es gemeinsam in die Arena."}
                </p>
              </div>
            </section>
            <section className="sm-pan">
              <header>
                <h2>Regelstand</h2>
                <small>{hasExistingRealSave ? "der bestehende Spielstand behält seine Regeln" : "gilt für den frischen Spielstand des Raums"}</small>
              </header>
              <div className="sm-in">
                {hasExistingRealSave ? (
                  <p className="sm-leise sm-raumtext">Der Raum setzt den vorhandenen Spielstand fort. Seinen Regelstand zeigen die Einstellungen im Spiel.</p>
                ) : (
                  <RegelstandListe regelstand={regelstand} kompakt />
                )}
              </div>
            </section>
          </div>
        </div>
      ) : joinBlocked ? (
        <div className="sm-sicht sm-an sm-s-einzeln" data-testid="room-join-blocked">
          <section className="sm-pan">
            <header>
              <h2>Dieser Raum ist nicht verfügbar</h2>
            </header>
            <div className="sm-in">
              <p className="sm-raumtext">
                {joinBlocked === ROOM_FULL_MESSAGE
                  ? "Der Raum ist voll: Alle drei Plätze sind vergeben."
                  : // F1 (Notausfahrt-Korrektur): dieser Raum-CODE ist weg, der SPIELSTAND dahinter
                    // aber nicht -- Chris hat ausdruecklich verlangt, dass ein Koop-Save nie solo
                    // weiterspielbar wird, also ist "verloren" hier bewusst NICHT die Botschaft.
                    // "Raum erstellen" auf der Startseite bindet automatisch an den aktiven Spielstand
                    // -- ist das noch derselbe Save, entsteht entweder ein neuer Raum dafuer oder
                    // (mit Login als nachgewiesener Host) der alte Sitz kommt zurueck
                    // (siehe `createRoom` in room-store.ts).
                    "Dieser Raum-Code ist nicht mehr aktiv. Der Spielstand dahinter ist deshalb nicht verloren — geh zur Startseite: ist er noch dein aktiver Spielstand, verbindet dich „Raum erstellen“ automatisch wieder."}
              </p>
              <Link className="sm-btn" href="/">
                Zur Startseite
              </Link>
            </div>
          </section>
        </div>
      ) : needsJoin ? (
        <div className="sm-sicht sm-an sm-s-einzeln" data-testid="room-join-panel">
          <section className="sm-pan">
            <header>
              <h2>{eigenerPlatz ? "Zurück auf deinen Platz" : "Diesem Raum beitreten"}</h2>
              <small>
                {eigenerPlatz
                  ? "Du bist mit dem Zugang angemeldet, dem hier ein Platz gehört."
                  : platzVerloren
                    ? "Der Platz in diesem Browser gilt nicht mehr, vermutlich wurde er auf einem anderen Gerät übernommen."
                    : "Du wurdest über einen Einladungslink hierher geschickt."}
              </small>
              <div className="sm-re">{verbindungTag}</div>
            </header>
            <div className="sm-in">
              {eigenerPlatz ? (
                <p className="sm-leise sm-raumtext">Deine Teams und dein Stand bleiben. Auf dem anderen Gerät gilt der Platz danach nicht mehr.</p>
              ) : (
                <>
                  <p className="sm-leise sm-raumtext">Trag deinen Namen ein und leg direkt los.</p>
                  <label className="sm-f">
                    <span>Anzeigename</span>
                    <input className="sm-fd" value={joinDisplayName} onChange={(event) => setJoinDisplayName(event.target.value)} data-testid="room-join-display-name" />
                  </label>
                </>
              )}
              <button
                className="sm-btn sm-haupt"
                type="button"
                disabled={isJoining || !isConnected || !joinDisplayName.trim()}
                data-testid="room-join-submit"
                onClick={() => {
                  setError(null);
                  setIsJoining(true);
                  socket.emit("joinRoom", { roomCode: roomCode.toUpperCase(), displayName: joinDisplayName });
                }}
              >
                {isJoining ? "Trete bei ..." : eigenerPlatz ? "Platz zurückholen" : "Beitreten"}
              </button>
            </div>
          </section>
        </div>
      ) : (
        <div className="sm-sicht sm-an sm-s-einzeln">
          <section className="sm-pan">
            <div className="sm-in">
              <p className="sm-leise">Raum wird geladen ...</p>
            </div>
          </section>
        </div>
      )}
    </StartRahmen>
  );
}

export default function RoomPage() {
  const params = useParams<{ roomCode: string }>();
  const roomCode = params?.roomCode?.toUpperCase();

  if (!roomCode) {
    return null;
  }

  return (
    <SocketProvider>
      <RoomScreen roomCode={roomCode} />
    </SocketProvider>
  );
}
