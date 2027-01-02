import type { RoomOwnershipPreset } from "@/types/events";
import type {
  MultiplayerRoomMeta,
  RoomRealtimeEvent,
  RoomRealtimeEventType,
  MultiplayerTurnState,
  OlyRoomState,
  RoomParticipant,
  RoomParticipantRole,
  ServerAuthoritativeWritePolicy,
  TeamControllerType,
  TeamOwnershipRecord,
} from "@/types/game";
import { buildRoomFlowState } from "@/lib/room/room-flow-controller";
import { matchesArenaScope, roomMatchdayScopeId } from "@/lib/room/arena-sync-state";
import { DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID, RAMONA_OWNER_ID } from "@/lib/foundation/team-control-settings";
import type { FoundationSaveModePreset } from "@/lib/persistence/foundation-save-mode";
import { LIGA_40_NEUE_TEAM_IDS, ligaFormatSchalter } from "@/lib/season/liga-format";

export const ONLINE_ROOM_TEAM_IDS = [
  "A-A",
  "B-B",
  "B-P",
  "C-C",
  "C-S",
  "D-L",
  "D-P",
  "G-G",
  "H-R",
  "L-K",
  "L-R",
  "M-M",
  "M-S",
  "N-N",
  "N-W",
  "P-C",
  "P-S",
  "R-C",
  "R-L",
  "R-R",
  "S-C",
  "S-S",
  "T-C",
  "T-G",
  "T-T",
  "U-A",
  "V-D",
  "V-V",
  "V-W",
  "W-L",
  "W-W",
  "Z-H",
];

/**
 * Teams eines NEUEN Raum-Spiels (Liga-Format 40, 18.12.): die 32 bisherigen plus die acht neuen am Ende (die Reihenfolge der ersten 32 bleibt, damit
 * `slice(0, hostCount)` der Voreinstellungen dieselben Teams ergibt). Nur Server (liest den Schalter `OLY_LIGA_FORMAT`); ohne Schalter genau `ONLINE_ROOM_TEAM_IDS`.
 */
export function onlineRoomTeamIds(): readonly string[] {
  return ligaFormatSchalter() === "40" ? [...ONLINE_ROOM_TEAM_IDS, ...LIGA_40_NEUE_TEAM_IDS.filter((id) => !(ONLINE_ROOM_TEAM_IDS as readonly string[]).includes(id))] : ONLINE_ROOM_TEAM_IDS;
}

const FOUR_PLUS_FOUR_HOST_TEAM_IDS = ["P-S", "D-P", "M-M", "V-W"];
const FOUR_PLUS_FOUR_FRANKY_TEAM_IDS = ["M-S", "P-C", "C-S", "G-G"];
const FOUR_PLUS_FOUR_RAMONA_TEAM_IDS = ["B-B", "H-R", "R-R", "W-W"];

/** Die zwei Gastplaetze eines Raums, in der Reihenfolge, in der sie ohne Login vergeben werden. */
export const RAUM_GAST_OWNER_IDS = [FRANKY_OWNER_ID, RAMONA_OWNER_ID] as const;

/**
 * Findet den Gast, der im Spielstand Franky ist, strukturell ueber Sitzrolle und `ownerId`, NICHT ueber den frei
 * editierbaren Anzeigenamen (ein Host namens "Franky" haette sonst sich selbst getroffen). Beides vergibt der Server
 * beim Beitritt (`joinRoom`, room-store.ts). `null`, solange Franky nicht im Raum ist.
 */
export function resolveFrankyParticipant(participants: RoomParticipant[]): RoomParticipant | null {
  return participants.find((entry) => resolveRoomParticipantActiveOwnerId(entry) === FRANKY_OWNER_ID) ?? null;
}

/** Wie `resolveFrankyParticipant`, fuer den Gast, der im Spielstand Ramona ist. */
export function resolveRamonaParticipant(participants: RoomParticipant[]): RoomParticipant | null {
  return participants.find((entry) => resolveRoomParticipantActiveOwnerId(entry) === RAMONA_OWNER_ID) ?? null;
}

/**
 * Welchen Gastplatz bekommt ein Beitretender? Der angemeldete Zugang entscheidet (Ramona ist auch dann Ramona, wenn sie
 * zuerst kommt); ohne passenden Zugang der erste freie in der Reihenfolge Franky, Ramona. `null`: beide vergeben.
 */
export function freierGastPlatz(participants: RoomParticipant[], sitzungsOwnerId?: string | null): string | null {
  const vergeben = new Set(participants.map((entry) => resolveRoomParticipantActiveOwnerId(entry)));
  const frei = RAUM_GAST_OWNER_IDS.filter((ownerId) => !vergeben.has(ownerId));
  return frei.find((ownerId) => ownerId === sitzungsOwnerId) ?? frei[0] ?? null;
}

/**
 * Findet den eigenen Sitz im zuletzt bekannten Raum-Snapshot ueber `participantId`.
 *
 * FUND (Paket B, docs/MULTIPLAYER_SAISONWECHSEL_PLAN.md): dieselbe Suche stand vorher an zwei
 * Stellen einzeln direkt im JSX/Hook — fuer den Room-Chip
 * (app/foundation/FoundationShellRouterBody.tsx) und fuer den Host-Vorbehalt am Saisonwechsel-
 * Gate (lib/foundation/tabs/use-foundation-cross-tab-season-briefing.ts). Eine Quelle statt zwei
 * Kopien, die beim naechsten Umbau des Teilnehmer-Modells sonst auseinanderlaufen wuerden.
 *
 * `null`, wenn (noch) kein Snapshot geladen ist oder der eigene Sitz darin (noch) nicht auftaucht
 * (z. B. kurz nach dem Verbindungsaufbau) — ein klar benannter Rueckfall statt eines geratenen
 * Treffers. NUR ANZEIGE, NIE BERECHTIGUNG (siehe Kommentar an `resolveRoomParticipantActiveOwnerId`
 * unten): die eigentliche Autoritaet fuer Host-Aktionen bleibt ausschliesslich
 * `server-authoritative-write-guard.ts` (`HOST_LEVEL_ACTIONS`, `participant.role === "host"`).
 */
export function findOwnRoomParticipant(
  roomLiveState: Pick<OlyRoomState, "roomParticipants"> | null,
  participantId: string | null | undefined,
): RoomParticipant | null {
  if (!roomLiveState || !participantId) {
    return null;
  }
  return roomLiveState.roomParticipants.find((participant) => participant.participantId === participantId) ?? null;
}

/**
 * Ordnet einen Teilnehmer der Owner-ID zu, die der Foundation-Client fuer Sichtbarkeit/Verwaltbarkeit braucht
 * (`teamControlSettings[teamId].ownerId`) — NICHT dieselbe Groesse wie `participant.userId`, das ohne Login ein
 * zufaelliger `user-<uuid>`-String ist. Host = Chris, Gast = sein beim Beitritt vergebener Platz (`ownerId`,
 * Franky oder Ramona; Raeume von vor dem 27.12. ohne das Feld: Franky).
 *
 * NUR ANZEIGE, NIE BERECHTIGUNG: die einzige Autoritaet bleibt das Sitz-Token
 * (`authorizeServerRoomWrite`/`authorizeTeamWrite`). `null` fuer Zuschauer.
 */
export function resolveRoomParticipantActiveOwnerId(participant: Pick<RoomParticipant, "role" | "ownerId">): string | null {
  if (participant.role === "host") {
    return DEFAULT_ACTIVE_OWNER_ID;
  }
  if (participant.role === "player") {
    return participant.ownerId ?? FRANKY_OWNER_ID;
  }
  return null;
}

export const SERVER_AUTHORITATIVE_WRITE_POLICY: ServerAuthoritativeWritePolicy = {
  clientMayWriteDirectly: false,
  serverValidatesRoomMembership: true,
  serverValidatesTeamOwnership: true,
  serverValidatesSaveAndStep: true,
  serverValidatesConfirmToken: true,
  localSandboxForbidsPrismaWrites: true,
};

export function createMultiplayerRoomMeta(input: {
  roomCode: string;
  saveId?: string | null;
  createdByUserId: string;
  now?: string;
}): MultiplayerRoomMeta {
  const now = input.now ?? new Date().toISOString();
  return {
    roomId: `room-${input.roomCode.toLowerCase()}`,
    roomCode: input.roomCode,
    saveId: input.saveId ?? "local-sandbox-active-save",
    hostUserId: input.createdByUserId,
    status: "lobby",
    createdByUserId: input.createdByUserId,
    activeSeasonId: "season-1",
    activeMatchday: 1,
    createdAt: now,
    updatedAt: now,
    // Siehe Kommentar am Feld (types/game.ts): erst eine explizite Lobby-Aktion setzt das auf
    // true, nicht diese Erst-Anlage.
    ownershipAssignedByHost: false,
  };
}

export function buildParticipant(input: {
  participantId: string;
  userId: string;
  displayName: string;
  role: RoomParticipant["role"];
  ownerId?: string;
  connectionStatus?: RoomParticipant["connectionStatus"];
  readyState?: RoomParticipant["readyState"];
  controlledTeamIds?: string[];
  now?: string;
}): RoomParticipant {
  return {
    participantId: input.participantId,
    userId: input.userId,
    displayName: input.displayName,
    connectionStatus: input.connectionStatus ?? "online",
    role: input.role,
    ...(input.ownerId ? { ownerId: input.ownerId } : {}),
    controlledTeamIds: input.controlledTeamIds ?? [],
    readyState: input.readyState ?? "not_ready",
    lastSeenAt: input.now ?? new Date().toISOString(),
  };
}

export function canParticipantControlTeam(state: Pick<OlyRoomState, "roomParticipants" | "teamOwnership">, participantId: string, teamId: string) {
  const participant = state.roomParticipants.find((entry) => entry.participantId === participantId);
  const ownership = state.teamOwnership.find((entry) => entry.teamId === teamId);
  return Boolean(
    participant &&
      participant.connectionStatus !== "offline" &&
      ownership?.controllerType === "human" &&
      ownership.participantId === participant.participantId,
  );
}

export type TeamWriteAction =
  | "buy"
  /**
   * Liga-Draft im Einzelschritt (/api/draft): Pick, Auslassen, Fertig, Ueberspringen, Auto-Pick und das Vorspulen der
   * KI-Zuege. Team-Ebene: wer schreibt, muss ein eigenes Team im Spielstand fuehren (beim Vorspulen beweist das nur
   * den Sitz — die KI-Zuege selbst gehoeren keinem Menschen).
   */
  | "draft_pick"
  | "sell"
  | "lineup_save"
  | "facility_apply"
  | "xp_spend"
  | "contract_renewal"
  | "training_update"
  /** Chronische Leiden: Behandlung beginnen oder beenden (24.12.). */
  | "leiden_behandlung"
  /** Ansprache an einen eigenen Spieler (26.12., /api/ansprache). */
  | "ansprache"
  | "reise"
  | "ansage"
  | "herausforderung"
  | "zuruf"
  /** Fertig für eine Woche ohne Spiel (26.12., /api/kalender/fertig). */
  | "kalender_fertig"
  /** Winterpause: Bahnen merken, zurueckstellen, Anfragen an die KI geben (27.12., /api/winterpause). */
  | "winterpause"
  /** Vorgaben an den Assistenten fuer die Routine (26.12., /api/assistent). */
  | "assistent_vorgaben"
  /** Assistentin „Erzähl mir“ (27.12.): merkt je Team, bis wohin sie erzählt hat. */
  | "assistent_rueckblick"
  /** Gezeigte Drei-Karten der Startseite (27.12., /api/karten-merker). */
  | "karten_merker"
  | "formcards"
  | "formcards_season_regenerate"
  | "lineup_ai_batch_apply"
  | "ai_preseason_background"
  | "ai_picks_run_execute"
  | "ai_market_plan_apply"
  | "ai_roster_fill_execute"
  | "ai_xp_spend_apply"
  | "matchday_resolve"
  | "season_transition"
  | "season_completion"
  | "cash_prize_apply"
  | "standings_apply"
  | "sponsor_choice"
  | "credit_borrow"
  | "credit_early_payoff"
  | "vorstand_budget_update"
  /** Ausruestung (Phase 1a, 22.11.): Truhe oeffnen, Fund waehlen, Teil zerlegen. */
  | "ausruestung_update"
  /** Arena (22.11.): Ausbau von Hand und Dauerkarten-Wahl. */
  | "arena_update"
  /** Marketing (23.11.): Aushaengeschild waehlen. */
  | "marketing_update"
  /** Postfach: Gelesen-Markierung je Manager (21.11.). */
  | "inbox_gelesen"
  /** Teil-Speichern (24.12.): Merken, Entfernen, Umsortieren, Verkauf vormerken. */
  | "merken"
  | "ereignis_antwort"
  /** Saisonende-Feier: gesehen-Marke je Manager (29.11.). */
  | "feier_gesehen"
  /** Großer Abend: den schönsten Moment an die Wand hängen (27.12., /api/saisonende/wand). */
  | "saisonwand"
  /** Auf-/Abstiegs-Playoff: ein Spiel eines Duells rechnen (22.12.). */
  | "playoff_spiel"
  /** Tutorial: Stand je Manager (13.12.). */
  | "tutorial_stand"
  | "player_generator_commit"
  | "team_identity_update"
  | "team_control_update"
  /**
   * Mensch/KI je Team umstellen — WER ein Team führt, nicht wie es geführt wird.
   *
   * Eigene Aktion und ausdrücklich HOST-LEVEL (siehe `HOST_LEVEL_ACTIONS`): `team_control_update`
   * schließt `controlMode`, `ownerId` und `ownerSlot` bewusst aus, damit ein beliebiger Teilnehmer
   * sich kein Team nehmen kann. Die Umstellung selbst muss es trotzdem geben — Chris' Entscheidung
   * vom 20.08.2026 zu `17xs83`: „es muss eine möglichkeit geben das sauber umzustellen … und DAS
   * gilt dann auch überall", mit der Zuständigkeit beim Host, wie bei Draft und Simulation.
   *
   * Sie schreibt saveweit (die Zuordnung aller Teams auf einmal) und hat deshalb ohnehin kein
   * einzelnes `teamId`, gegen das sich autorisieren ließe.
   */
  | "team_ownership_update"
  | "spielregel_update"
  | "team_captain_assign"
  | "new_game_flow_step"
  | "contract_negotiation_outcome"
  /**
   * Vertragsaufloesung annehmen/ablehnen. Eigene Aktion statt
   * `contract_negotiation_outcome`: eine Aufloesung beendet einen Vertrag und kostet eine
   * Abfindung, eine Verhandlung verlaengert ihn — im Raum-Protokoll dieselbe Marke zu
   * verwenden hiesse, dem Mitspieler das Falsche zu melden.
   *
   * Team-Ebene, NICHT host-level: die Entscheidung gehoert dem Team, dessen Spieler geht.
   */
  | "contract_dissolution";

export type TeamWriteAuthorizationReason =
  | "ok"
  | "participant_missing"
  | "participant_offline"
  | "participant_has_no_team_ownership"
  | "team_ownership_missing"
  | "team_not_human_controlled"
  | "active_manager_team_is_ui_only"
  | "control_mode_is_not_permission";

export type TeamWriteAuthorizationResult = {
  allowed: boolean;
  reason: TeamWriteAuthorizationReason;
};

export function authorizeTeamWrite(input: {
  state: Pick<OlyRoomState, "roomParticipants" | "teamOwnership">;
  participantId?: string | null;
  teamId: string;
  action: TeamWriteAction;
  activeManagerTeamId?: string | null;
  controlMode?: TeamControllerType | "manual" | null;
}): TeamWriteAuthorizationResult {
  const participant = input.participantId
    ? input.state.roomParticipants.find((entry) => entry.participantId === input.participantId)
    : null;
  if (!participant) {
    return { allowed: false, reason: "participant_missing" };
  }
  if (participant.connectionStatus === "offline") {
    return { allowed: false, reason: "participant_offline" };
  }

  const ownership = input.state.teamOwnership.find((entry) => entry.teamId === input.teamId);
  if (!ownership) {
    return input.activeManagerTeamId === input.teamId
      ? { allowed: false, reason: "active_manager_team_is_ui_only" }
      : { allowed: false, reason: "team_ownership_missing" };
  }

  if (ownership.controllerType !== "human") {
    return input.controlMode
      ? { allowed: false, reason: "control_mode_is_not_permission" }
      : { allowed: false, reason: "team_not_human_controlled" };
  }

  if (ownership.participantId !== participant.participantId) {
    if (input.activeManagerTeamId === input.teamId) {
      return { allowed: false, reason: "active_manager_team_is_ui_only" };
    }
    return participant.controlledTeamIds.length === 0
      ? { allowed: false, reason: "participant_has_no_team_ownership" }
      : { allowed: false, reason: "team_ownership_missing" };
  }

  return { allowed: true, reason: "ok" };
}

/**
 * Eine Tabellenzeile pro Preset (E1, docs/MULTIPLAYER_MODI_1V1_2V2_PLAN.md): `hostCount`/
 * `guestCount` sind die Standardgroesse, wenn KEINE feste Liste vorgegeben ist -- die drei
 * zaehlenbasierten Presets (1/2/4 fuer Chris, Rest KI) nehmen dann einfach die ersten Eintraege
 * aus dem `teamIds`-Parameter von `buildOwnershipForPreset` (GENAU wie im alten Code:
 * `teamIds.slice(0, hostCount)`). `guestCount: 0` bei diesen dreien haelt fest, was gemessen
 * unveraendertes Verhalten ist: ein zweiter Teilnehmer (Franky) bekommt in einem Solo-Preset KEINE
 * Teams, selbst wenn er im Raum sitzt -- der alte Code gatete `frankyCount` direkt auf den
 * Preset-Namen (`preset === "chris_4_franky_4_rest_ai" && franky ? 4 : 0`), also fuer die drei
 * anderen Presets immer 0.
 *
 * `hostTeamIds`/`guestTeamIds` sind bei den drei Zweier-Presets (4+4, 2+2, 1+1) gesetzt, weil Chris
 * und Franky dort feste, einander garantiert nicht ueberschneidende Teams bekommen sollen --
 * unabhaengig von der Reihenfolge im `teamIds`-Array. E5 (PFLICHT laut Auftrag): 1+1/2+2
 * (`chris_1_franky_1_rest_ai`/`chris_2_franky_2_rest_ai`, Paket 2) nehmen ausdruecklich `.slice(0,
 * 1)` bzw. `.slice(0, 2)` von GENAU `FOUR_PLUS_FOUR_HOST_TEAM_IDS`/`..._FRANKY_TEAM_IDS` -- keine
 * zweite Liste, dieselben Teams fallen in derselben Reihenfolge wie bei 4+4.
 *
 * `saveMode` (Paket 2): der `FoundationSaveModePreset`, den ein mit diesem Preset gestarteter Raum
 * im Spielstand traegt. ENTSCHEIDUNG (Baustelle 2 im Auftrag: "gehoert das in dieselbe Tabelle?"):
 * JA -- es ist dieselbe Groesse (eine Eigenschaft PRO PRESET), eine zweite preset-indizierte Map
 * waere die zweite Quelle, die die Hausregel ausdruecklich verbietet. GEMESSEN, nicht geraten: vor
 * diesem Paket schrieben `startRoom`/`syncRoomOwnershipToBoundSave` (room-store.ts)
 * `saveMode: "online_4v4"` woertlich, fuer JEDEN Preset -- auch fuer die drei Solo-Presets im Raum.
 * Die vier alten Zeilen tragen deshalb weiterhin `"online_4v4"` (Gegenprobe 5 im Auftrag: 4+4 und
 * alle Solo-Modi bleiben zeichengenau unveraendert); nur die zwei NEUEN Zeilen bekommen ihren
 * eigenen Save-Modus (E4: `online_1v1`/`online_2v2`).
 */
type PresetOwnershipSpec = {
  hostCount: number;
  guestCount: number;
  hostTeamIds?: string[];
  guestTeamIds?: string[];
  /** Dritter Mensch: so viele Teams wie der zweite (`guestCount`), aus einer eigenen Liste. */
  dritteTeamIds?: string[];
  saveMode: FoundationSaveModePreset;
};

/**
 * DIE ZEILENFOLGE HIER IST DIE ANZEIGEREIHENFOLGE IM AUSWAHLFELD — bitte beim Umsortieren
 * mitdenken. `ROOM_OWNERSHIP_PRESET_IDS` (unten) leitet sich per `Object.keys` aus dieser Tabelle
 * ab, und BEIDE Oberflaechen bauen ihr Auswahlfeld daraus. Wer die Tabelle "der Ordnung halber"
 * anders sortiert, sortiert damit das Auswahlfeld um, ohne eine Zeile Oberflaechen-Code
 * anzufassen. Das ist gewollt (eine Quelle), aber es sieht man der Tabelle sonst nicht an.
 *
 * SORTIERT NACH GROESSE (Entscheidung von Chris): erst ein Team, dann eins pro Spieler, dann zwei,
 * zwei pro Spieler, vier, vier pro Spieler. Vorher standen die vier alten Modi zuerst und die
 * beiden neuen hinten angehaengt — die Reihenfolge, in der sie entstanden sind, nicht die, in der
 * man sie aussucht.
 */
const PRESET_OWNERSHIP_TABLE: Record<RoomOwnershipPreset, PresetOwnershipSpec> = {
  chris_1_rest_ai: { hostCount: 1, guestCount: 0, saveMode: "online_4v4" },
  chris_1_franky_1_rest_ai: {
    hostCount: 1,
    guestCount: 1,
    hostTeamIds: FOUR_PLUS_FOUR_HOST_TEAM_IDS.slice(0, 1),
    guestTeamIds: FOUR_PLUS_FOUR_FRANKY_TEAM_IDS.slice(0, 1),
    dritteTeamIds: FOUR_PLUS_FOUR_RAMONA_TEAM_IDS.slice(0, 1),
    saveMode: "online_1v1",
  },
  chris_2_rest_ai: { hostCount: 2, guestCount: 0, saveMode: "online_4v4" },
  chris_2_franky_2_rest_ai: {
    hostCount: 2,
    guestCount: 2,
    hostTeamIds: FOUR_PLUS_FOUR_HOST_TEAM_IDS.slice(0, 2),
    guestTeamIds: FOUR_PLUS_FOUR_FRANKY_TEAM_IDS.slice(0, 2),
    dritteTeamIds: FOUR_PLUS_FOUR_RAMONA_TEAM_IDS.slice(0, 2),
    saveMode: "online_2v2",
  },
  chris_4_rest_ai: { hostCount: 4, guestCount: 0, saveMode: "online_4v4" },
  chris_4_franky_4_rest_ai: {
    hostCount: FOUR_PLUS_FOUR_HOST_TEAM_IDS.length,
    guestCount: FOUR_PLUS_FOUR_FRANKY_TEAM_IDS.length,
    hostTeamIds: FOUR_PLUS_FOUR_HOST_TEAM_IDS,
    guestTeamIds: FOUR_PLUS_FOUR_FRANKY_TEAM_IDS,
    dritteTeamIds: FOUR_PLUS_FOUR_RAMONA_TEAM_IDS,
    saveMode: "online_4v4",
  },
};

/**
 * Die MENGE aller Raum-Presets, aus der Tabelle abgeleitet -- E3 (docs/MULTIPLAYER_MODI_1V1_2V2_PLAN.md):
 * "Zieh die MENGE der Modi in eine exportierte Quelle." `Object.keys` auf einem `Record<RoomOwnershipPreset,
 * ...>` traegt JEDEN Preset garantiert genau einmal, in der Reihenfolge der Objektliteral-Zeilen oben
 * (JS-Laufzeitgarantie fuer String-Schluessel) -- und der `Record`-Typ zwingt ohnehin zu einer
 * Tabellenzeile fuer jeden neuen `RoomOwnershipPreset`-Wert (TS-Fehler sonst), die ID-Liste zieht
 * automatisch nach.
 *
 * FUND (Befund 1.3 im Plan): `app/HomePageClient.tsx` und `app/room/[roomCode]/RoomPageClient.tsx`
 * pflegten die MENGE der Presets bisher als zwei eigene `PRESET_OPTIONS`-Arrays -- ein Preset, der
 * nur in einer der beiden Dateien landete, war an der anderen unsichtbar. Beide Oberflaechen bauen
 * ihre Beschriftungen jetzt aus DIESER Liste; die Beschriftung selbst darf je Stelle verschieden
 * bleiben (E3 sagt das ausdruecklich), die Menge nicht mehr.
 */
export const ROOM_OWNERSHIP_PRESET_IDS = Object.keys(PRESET_OWNERSHIP_TABLE) as RoomOwnershipPreset[];

/**
 * Der `FoundationSaveModePreset`, den ein mit `preset` gestarteter/umverteilter Raum im Spielstand
 * traegt (Kommentar an `PresetOwnershipSpec.saveMode` oben begruendet die Tabellenzeile je Preset).
 *
 * `null`/`undefined`/unbekannt faellt auf `"online_4v4"` zurueck -- das war schon VOR Paket 2 der
 * einzige Wert, den `startRoom`/`syncRoomOwnershipToBoundSave` (room-store.ts) fuer JEDEN Raum
 * schrieben, auch fuer einen Raum ganz ohne erkanntes `createdWithPreset`. Bewusst KEIN Wurf wie bei
 * `buildOwnershipForPreset`/`UnknownRoomOwnershipPresetError`: anders als dort blockiert ein
 * unbekannter Preset hier keinen Beitritt, sondern waehlt nur die Beschriftung/Obergrenze des
 * gebundenen Spielstands -- derselbe "gnaedige" Rueckfall wie in `wendeOwnershipPresetGnaedigAn`
 * (room-store.ts), nur fuer den Save-Modus statt fuer die Team-Zuteilung.
 */
export function resolveFoundationSaveModeForPreset(
  preset: RoomOwnershipPreset | null | undefined,
): FoundationSaveModePreset {
  if (!preset) {
    return "online_4v4";
  }
  return PRESET_OWNERSHIP_TABLE[preset]?.saveMode ?? "online_4v4";
}

/**
 * E2 (docs/MULTIPLAYER_MODI_1V1_2V2_PLAN.md): der alte Code kannte fuer einen nicht in der
 * Ternaer-Kette erkannten Preset keinen Fehlerfall -- `hostCount` fiel ueber den letzten `: 4` der
 * Kette still auf vier Teams zurueck (alter Stand, online-room-model.ts:304: `preset ===
 * "chris_1_rest_ai" ? 1 : preset === "chris_2_rest_ai" ? 2 : 4`). Ein Tippfehler oder ein Preset
 * aus einer anderen Serverversion bekam damit lautlos die falsche Zuteilung. Dieser Wurf macht den
 * Fall benennbar: `buildOwnershipForPreset` liefert fuer einen unbekannten Preset gar nichts mehr,
 * statt eine geratene Zahl Teams.
 *
 * Fuer eine EXPLIZITE Host-Aktion (Preset beim Anlegen, Preset-Knopf im Raum) ist das der
 * richtige, sichtbare Fehler. Fuer den Beitritts-Rueckfall auf einen ALTEN, gespeicherten Preset-
 * Namen (`joinRoom`, room-store.ts, `multiplayerRoom.createdWithPreset`) waere ein ungefangener
 * Wurf dagegen teuer -- siehe Kommentar an `wendeOwnershipPresetGnaedigAn` dort, wo genau dieser
 * Fall abgefangen wird, statt den Beitritt scheitern zu lassen.
 */
export class UnknownRoomOwnershipPresetError extends Error {
  constructor(public readonly preset: string) {
    super(`Unbekannter Raum-Modus in buildOwnershipForPreset: "${preset}".`);
    this.name = "UnknownRoomOwnershipPresetError";
  }
}

/** Die Team-Zuteilung als Liste: wer nicht genannt ist, ist KI. */
function ownershipAusZuteilung(
  zuteilung: ReadonlyArray<{ participant: RoomParticipant | null; teamIds: string[] }>,
  teamIds: readonly string[],
): TeamOwnershipRecord[] {
  return teamIds.map((teamId) => {
    const treffer = zuteilung.find((eintrag) => eintrag.participant && eintrag.teamIds.includes(teamId))?.participant;
    if (treffer) {
      return {
        teamId,
        controllerType: "human",
        participantId: treffer.participantId,
        userId: treffer.userId,
        ownerDisplayName: treffer.displayName,
      };
    }
    return { teamId, controllerType: "ai", ownerDisplayName: "AI" };
  });
}

/** Die vorgeschlagenen Teams eines Gastplatzes; ein Modus ohne Gast-Teams schlaegt wie 4+4 vor. */
export function presetGastTeamIds(preset: RoomOwnershipPreset | null | undefined, ownerId: string | null): string[] {
  const spec = preset ? PRESET_OWNERSHIP_TABLE[preset] : null;
  const gilt = spec && spec.guestCount > 0 ? spec : PRESET_OWNERSHIP_TABLE.chris_4_franky_4_rest_ai;
  return (ownerId === RAMONA_OWNER_ID ? gilt.dritteTeamIds : gilt.guestTeamIds) ?? [];
}

export function buildOwnershipForPreset(
  participants: RoomParticipant[],
  preset: RoomOwnershipPreset,
  teamIds: readonly string[] = onlineRoomTeamIds(),
): TeamOwnershipRecord[] {
  const host = participants.find((entry) => entry.role === "host") ?? participants[0] ?? null;
  const franky = resolveFrankyParticipant(participants);
  const ramona = resolveRamonaParticipant(participants);

  const spec = PRESET_OWNERSHIP_TABLE[preset];
  if (!spec) {
    throw new UnknownRoomOwnershipPresetError(preset);
  }

  // `.filter(teamIds.includes)` war im alten Code nur fuer die feste 4+4-Liste noetig (Beschraenkung
  // auf den `teamIds`-Parameter, Gegenprobe 4 im Auftrag). Fuer die slice-Variante ist er ein
  // No-op, weil deren Eintraege schon aus `teamIds` stammen -- deshalb hier einheitlich statt wie
  // vorher zweigeteilt.
  const imRaum = (ids: string[]) => ids.filter((teamId) => teamIds.includes(teamId));
  return ownershipAusZuteilung(
    [
      { participant: host, teamIds: imRaum(spec.hostTeamIds ?? teamIds.slice(0, spec.hostCount)) },
      { participant: franky, teamIds: imRaum(spec.guestTeamIds ?? teamIds.slice(spec.hostCount, spec.hostCount + spec.guestCount)) },
      {
        participant: ramona,
        teamIds: imRaum(spec.dritteTeamIds ?? teamIds.slice(spec.hostCount + spec.guestCount, spec.hostCount + spec.guestCount * 2)),
      },
    ],
    teamIds,
  );
}

/**
 * Ein Zweier-Modus sagt, WIE VIELE Teams jede Seite führt, nicht welche. Nennt der Spielstand beide Seiten in genau dieser
 * Anzahl (die im Neuspiel-Dialog gewählten Klubs), gelten diese statt der festen Standardteams (24.12., Zwei-Spieler-Test:
 * „1 + 1“ ersetzte die gewählten Klubs stillschweigend durch P-S und M-S).
 */
export function standTeamsPassenZumPreset(preset: RoomOwnershipPreset, stand: ExplicitTeamSelectionInput): boolean {
  const spec = PRESET_OWNERSHIP_TABLE[preset];
  if (!spec || spec.guestCount === 0 || stand.chrisTeamIds.length !== spec.hostCount) return false;
  // Ohne Franky-Klubs zaehlt Ramona als zweite Seite (27.12.).
  const gast = stand.frankyTeamIds.length || (stand.ramonaTeamIds?.length ?? 0);
  return gast === spec.guestCount;
}

export const MAX_TEAMS_PER_HUMAN_PARTICIPANT = 4;

export type ExplicitTeamSelectionInput = {
  chrisTeamIds: string[];
  frankyTeamIds: string[];
  ramonaTeamIds?: string[];
};

export type ExplicitTeamOwnershipValidationReason =
  | "unknown_team_id"
  | "team_assigned_twice"
  | "too_many_teams_for_participant";

export type ExplicitTeamOwnershipValidationResult =
  | { ok: true; ownership: TeamOwnershipRecord[] }
  | { ok: false; reason: ExplicitTeamOwnershipValidationReason; message: string };

/**
 * Builds an explicit team-ownership map from host-chosen team-id lists, mirroring
 * buildOwnershipForPreset's output shape (host = Chris, the two guests = Franky and Ramona,
 * everything else stays AI). Unlike the preset builder this does not pick teams for the
 * host - the host names the exact team ids each human wants to play.
 */
export function buildExplicitTeamOwnership(
  participants: RoomParticipant[],
  selection: ExplicitTeamSelectionInput,
  teamIds: readonly string[] = onlineRoomTeamIds(),
): ExplicitTeamOwnershipValidationResult {
  const host = participants.find((entry) => entry.role === "host") ?? participants[0] ?? null;
  const franky = resolveFrankyParticipant(participants);
  const ramona = resolveRamonaParticipant(participants);

  // Without a joined participant there is nobody to own their teams yet - they simply stay
  // AI-controlled until that person joins and the host re-assigns.
  const zuteilung = [
    { participant: host, name: host?.displayName ?? "Chris", teamIds: Array.from(new Set(selection.chrisTeamIds ?? [])) },
    { participant: franky, name: franky?.displayName ?? "Franky", teamIds: franky ? Array.from(new Set(selection.frankyTeamIds ?? [])) : [] },
    { participant: ramona, name: ramona?.displayName ?? "Ramona", teamIds: ramona ? Array.from(new Set(selection.ramonaTeamIds ?? [])) : [] },
  ];
  const alle = zuteilung.flatMap((eintrag) => eintrag.teamIds);

  const teamIdSet = new Set(teamIds);
  const unknownTeamId = alle.find((teamId) => !teamIdSet.has(teamId));
  if (unknownTeamId) {
    return { ok: false, reason: "unknown_team_id", message: `Unbekanntes Team: ${unknownTeamId}.` };
  }

  const overlap = alle.find((teamId, index) => alle.indexOf(teamId) !== index);
  if (overlap) {
    return {
      ok: false,
      reason: "team_assigned_twice",
      message: `Team ${overlap} kann nicht gleichzeitig zwei Mitspielern zugewiesen werden.`,
    };
  }

  const zuViel = zuteilung.find((eintrag) => eintrag.teamIds.length > MAX_TEAMS_PER_HUMAN_PARTICIPANT);
  if (zuViel) {
    return {
      ok: false,
      reason: "too_many_teams_for_participant",
      message: `${zuViel.name} kann maximal ${MAX_TEAMS_PER_HUMAN_PARTICIPANT} Teams uebernehmen.`,
    };
  }

  return { ok: true, ownership: ownershipAusZuteilung(zuteilung, teamIds) };
}

export function applyExplicitTeamOwnershipToState(
  state: OlyRoomState,
  selection: ExplicitTeamSelectionInput,
): { ok: true; state: OlyRoomState } | { ok: false; reason: ExplicitTeamOwnershipValidationReason; message: string } {
  const validated = buildExplicitTeamOwnership(state.roomParticipants, selection);
  if (!validated.ok) {
    return validated;
  }

  const ownership = validated.ownership;
  const participants = syncParticipantControlledTeams(state.roomParticipants, ownership);
  const multiplayerRoom = {
    ...state.multiplayerRoom,
    updatedAt: new Date().toISOString(),
  };

  const nextState: OlyRoomState = {
    ...state,
    multiplayerRoom,
    roomParticipants: participants,
    teamOwnership: ownership,
    systemControlledTeamIds: ownership.filter((entry) => entry.controllerType === "ai").map((entry) => entry.teamId),
    turnState: buildTurnState({
      roomStatus: multiplayerRoom.status,
      participants,
      ownership,
      // Eine Umverteilung aendert, WER welches Team fuehrt — nicht, WO im Spieltagszyklus der Raum
      // steht. Ohne dieses Weiterreichen faellt `buildTurnState` auf seine Vorgabe "lobby_ready"
      // zurueck, und `buildRoomFlowState` (das den Schritt aus genau diesem `turnState` liest)
      // zieht den ganzen Raum mit. Nachgemessen mit einem Raum bei "standings": beide Wege —
      // Preset-Knopf wie ausdrueckliche Teamwahl — landeten danach auf "lobby_ready".
      currentStep: state.turnState.currentStep,
    }),
    roomFlowState: buildRoomFlowState({
      state: {
        multiplayerRoom,
        roomParticipants: participants,
        teamOwnership: ownership,
        systemControlledTeamIds: ownership.filter((entry) => entry.controllerType === "ai").map((entry) => entry.teamId),
        turnState: buildTurnState({
          roomStatus: multiplayerRoom.status,
          participants,
          ownership,
          currentStep: state.turnState.currentStep,
        }),
      },
      currentStep: state.turnState.currentStep,
      // Aus demselben Grund weitergereicht wie in `syncPlayers` (room-store.ts): dieser Neubau hat
      // den Spielstand nicht zur Hand. Ohne das faellt die einmal ermittelte Auskunft "Saison
      // laeuft noch" auf null zurueck und der Host-Knopf am Zyklus-Ende ist falsch beschriftet.
      aiAutoCompletedTeamIds: state.roomFlowState?.aiAutoCompletedTeamIds,
      seasonContinues: state.roomFlowState?.seasonContinues,
    }),
    serverWritePolicy: SERVER_AUTHORITATIVE_WRITE_POLICY,
  };

  return { ok: true, state: nextState };
}

export function syncParticipantControlledTeams(
  participants: RoomParticipant[],
  ownership: TeamOwnershipRecord[],
): RoomParticipant[] {
  return participants.map((participant) => ({
    ...participant,
    controlledTeamIds: ownership
      .filter((entry) => entry.controllerType === "human" && entry.participantId === participant.participantId)
      .map((entry) => entry.teamId),
  }));
}

export function buildTurnState(input: {
  roomStatus: MultiplayerRoomMeta["status"];
  currentStep?: string;
  participants: RoomParticipant[];
  ownership: TeamOwnershipRecord[];
}): MultiplayerTurnState {
  const requiredParticipants = input.participants
    .filter((participant) => participant.role !== "spectator" && participant.controlledTeamIds.length > 0)
    .map((participant) => participant.participantId);
  const readyParticipants = input.participants
    .filter((participant) => requiredParticipants.includes(participant.participantId) && participant.readyState === "ready")
    .map((participant) => participant.participantId);
  const blockingTeams = input.ownership
    .filter(
      (entry) =>
        entry.controllerType === "human" &&
        entry.participantId != null &&
        !readyParticipants.includes(entry.participantId),
    )
    .map((entry) => entry.teamId);

  return {
    currentPhase: input.roomStatus,
    currentStep: input.currentStep ?? "lobby_ready",
    requiredParticipants,
    readyParticipants,
    blockingTeams,
    canAdvance: requiredParticipants.length > 0 && requiredParticipants.every((participantId) => readyParticipants.includes(participantId)),
  };
}

/**
 * Steps im Spieltag-Zyklus, in denen gerade eine Einsatzliste/Formkarte gebaut wird oder eine
 * Enthuellung laeuft. Team-Zuordnung waehrenddessen umzuhaengen wuerde eine halb gespeicherte
 * Aufstellung verwaisen lassen — genau das Risiko, das die Entscheidung in
 * docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md ("Team-Zuordnung mitten in der Saison aendern?") benennt.
 *
 * "standings" gehoert bewusst NICHT dazu: der Spieltag ist zu dem Zeitpunkt bereits aufgeloest
 * (das Ergebnis steht), es ist reine Rueckschau vor dem naechsten Zyklus — also schon "zwischen
 * zwei Spieltagen". Die Vorsaison-Schritte (`sell_players` .. `finalize_transfers`) laufen genau
 * einmal VOR dem ersten Spieltag (siehe Kommentar an `ROOM_FLOW_MATCHDAY_CYCLE_START` in
 * room-flow-controller.ts) und zaehlen aus demselben Grund nicht als "laufender Spieltag".
 */
const ROOM_FLOW_STEPS_WITH_ACTIVE_MATCHDAY = new Set<string>(["lineup", "formcards", "formcards_season_regenerate", "arena", "result"]);

/**
 * Laeuft im Raum gerade ein Spieltag (Aufstellung/Formkarten/Arena/Ergebnis) oder eine
 * Enthuellung? Massgeblich fuer die Sperre "Team-Zuordnung nur zwischen Spieltagen" (Stufe 1.3,
 * docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md).
 *
 * Zwei unabhaengige Signale, beide gepflegt in room-store.ts (`syncPlayers`/`advanceRoomArenaStep`
 * etc.):
 *   - `roomFlowState.step`: welcher Schritt des 12-Stufen-Flows gerade aktiv ist.
 *   - `arenaSyncState.status`: ob die Arena-Enthuellung fuer den AKTUELLEN Spieltag laeuft oder
 *     ihr Ergebnis noch nicht zurueckgesetzt ist ("idle" ist der einzige sichere Zustand).
 * Beide muessen geprueft werden: der Flow-Schritt kann schon auf "result" stehen, waehrend die
 * Arena technisch noch "revealing" ist (der Host hat den letzten Schritt gesendet, der Broadcast
 * mit dem neuen `roomFlowState.step` ist aber noch unterwegs) — ein Schreibvorgang, der nur eines
 * der beiden Felder prueft, haette in genau diesem schmalen Fenster ein falsches "frei".
 *
 * BEFUND B1 (docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md): `arenaSyncState.status` wird beim Anwenden
 * eines Spieltags auf `result_applied` gesetzt und NIE wieder auf `idle` zurueckgesetzt (Kommentar
 * an `matchesArenaScope`, arena-sync-state.ts) — ein `status !== "idle"`-Vergleich allein waere
 * damit ab dem ERSTEN Spieltag fuer den Rest des Raums permanent wahr, und die in Stufe 1.3 gebaute
 * "zwischen zwei Spieltagen erlaubt"-Umverteilung koennte nie mehr greifen. Der Fix: `status !==
 * "idle"` zaehlt nur noch, wenn der Sync-State auch zum AKTUELLEN Spieltag gehoert
 * (`matchesArenaScope`, dieselbe Pruefung, die den Host-Arena-Start-Guard schon vor demselben
 * Fehler bewahrt) — ein laengst abgeschlossener State eines VORIGEN Spieltags (anderes
 * `matchdayId`, `advanceRoomFlow` in room-store.ts erhoeht `activeMatchday` beim Weiterziehen)
 * gehoert nicht mehr zum aktuellen Spieltag und sperrt die Umverteilung folglich nicht mehr.
 */
export function isRoomMatchdayInProgress(
  state: Pick<OlyRoomState, "roomFlowState" | "arenaSyncState" | "multiplayerRoom">,
): boolean {
  // Ist der Raum ueber den gebuchten Spieltag hinaus, zaehlt der Schritt nicht mehr (23.12.): ihn schaltet im Spiel niemand mehr weiter,
  // er stuende nach dem ersten Arena-Start fuer immer auf "arena". Den Spieltag zieht `recordRoomGameplayWrite` aus dem Spielstand nach.
  if (
    state.arenaSyncState.status === "result_applied" &&
    state.arenaSyncState.matchdayId !== roomMatchdayScopeId(state.multiplayerRoom.activeMatchday)
  ) {
    return false;
  }
  if (ROOM_FLOW_STEPS_WITH_ACTIVE_MATCHDAY.has(state.roomFlowState.step)) {
    return true;
  }
  if (state.arenaSyncState.status === "idle") {
    return false;
  }
  return matchesArenaScope(state.arenaSyncState, {
    saveId: state.multiplayerRoom.saveId,
    seasonId: state.multiplayerRoom.activeSeasonId,
    matchdayId: roomMatchdayScopeId(state.multiplayerRoom.activeMatchday),
  });
}

export function applyOwnershipPresetToState(state: OlyRoomState, preset: RoomOwnershipPreset): OlyRoomState {
  const ownership = buildOwnershipForPreset(state.roomParticipants, preset);
  const participants = syncParticipantControlledTeams(state.roomParticipants, ownership);
  const multiplayerRoom = {
    ...state.multiplayerRoom,
    updatedAt: new Date().toISOString(),
  };

  return {
    ...state,
    multiplayerRoom,
    roomParticipants: participants,
    teamOwnership: ownership,
    systemControlledTeamIds: ownership.filter((entry) => entry.controllerType === "ai").map((entry) => entry.teamId),
    turnState: buildTurnState({
      roomStatus: multiplayerRoom.status,
      participants,
      ownership,
      // Eine Umverteilung aendert, WER welches Team fuehrt — nicht, WO im Spieltagszyklus der Raum
      // steht. Ohne dieses Weiterreichen faellt `buildTurnState` auf seine Vorgabe "lobby_ready"
      // zurueck, und `buildRoomFlowState` (das den Schritt aus genau diesem `turnState` liest)
      // zieht den ganzen Raum mit. Nachgemessen mit einem Raum bei "standings": beide Wege —
      // Preset-Knopf wie ausdrueckliche Teamwahl — landeten danach auf "lobby_ready".
      currentStep: state.turnState.currentStep,
    }),
    roomFlowState: buildRoomFlowState({
      state: {
        multiplayerRoom,
        roomParticipants: participants,
        teamOwnership: ownership,
        systemControlledTeamIds: ownership.filter((entry) => entry.controllerType === "ai").map((entry) => entry.teamId),
        turnState: buildTurnState({
          roomStatus: multiplayerRoom.status,
          participants,
          ownership,
          currentStep: state.turnState.currentStep,
        }),
      },
      currentStep: state.turnState.currentStep,
      // Aus demselben Grund weitergereicht wie in `syncPlayers` (room-store.ts): dieser Neubau hat
      // den Spielstand nicht zur Hand. Ohne das faellt die einmal ermittelte Auskunft "Saison
      // laeuft noch" auf null zurueck und der Host-Knopf am Zyklus-Ende ist falsch beschriftet.
      aiAutoCompletedTeamIds: state.roomFlowState?.aiAutoCompletedTeamIds,
      seasonContinues: state.roomFlowState?.seasonContinues,
    }),
    serverWritePolicy: SERVER_AUTHORITATIVE_WRITE_POLICY,
  };
}

export function createRoomEvent(input: {
  type: RoomRealtimeEventType;
  roomId: string;
  saveId: string;
  payload?: Record<string, unknown>;
  now?: string;
}): RoomRealtimeEvent {
  return {
    eventId: `room-event-${crypto.randomUUID()}`,
    type: input.type,
    roomId: input.roomId,
    saveId: input.saveId,
    timestamp: input.now ?? new Date().toISOString(),
    payload: input.payload,
  };
}

export function appendRoomEvent(
  state: OlyRoomState,
  type: RoomRealtimeEventType,
  payload?: Record<string, unknown>,
): OlyRoomState {
  return {
    ...state,
    roomEvents: [
      ...state.roomEvents,
      createRoomEvent({
        type,
        roomId: state.multiplayerRoom.roomId,
        saveId: state.multiplayerRoom.saveId,
        payload,
      }),
    ],
  };
}
