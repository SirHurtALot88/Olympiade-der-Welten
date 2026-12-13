export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { buildTeamControlSettingsMap, withNormalizedTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { normalizeTeamDelegationInput } from "@/lib/foundation/team-delegation";
import type { TeamDelegation } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite, authorizeTeamDelegationHostFallback } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

/**
 * Fields a caller may patch on a team's control settings. Deliberately excludes
 * `teamId`, `controlMode`, `ownerId` and `ownerSlot` — those determine *who* controls a
 * team and must never be settable by an arbitrary participant through this endpoint.
 * Cross-team ownership reassignment (moving a team between Chris/Franky, or claiming an
 * AI team) stays on the existing Team-Settings "Spielmodus & Team-Zuordnung" flow, which
 * remains solo/setup-time only for now (see route-level notes in Phase 2 report).
 */
type TeamControlPatch = {
  notes?: string | null;
  strategyLock?: string | null;
  displayLabel?: string | null;
  aiLineupPreviewEnabled?: boolean;
  aiLineupApplyEnabled?: boolean;
  aiLineupAutoApplyEnabled?: boolean;
  aiTransferPreviewEnabled?: boolean;
  aiTransferAutoApplyEnabled?: boolean;
  aiSellPreviewEnabled?: boolean;
  aiSellAutoApplyEnabled?: boolean;
  /**
   * Delegation je Bereich (18.11., lib/foundation/team-delegation.ts): `{ stufe, bereiche? }`.
   * `null` loescht die gespeicherte Delegation (= Voreinstellung des Besitzers). Die Liste der
   * selbst trainierten Spieler laeuft NICHT hier, sondern ueber `/api/training`.
   */
  delegation?: { stufe?: unknown; bereiche?: unknown } | null;
};

const PATCHABLE_FIELDS = [
  "notes",
  "strategyLock",
  "displayLabel",
  "aiLineupPreviewEnabled",
  "aiLineupApplyEnabled",
  "aiLineupAutoApplyEnabled",
  "aiTransferPreviewEnabled",
  "aiTransferAutoApplyEnabled",
  "aiSellPreviewEnabled",
  "aiSellAutoApplyEnabled",
] as const satisfies ReadonlyArray<keyof TeamControlPatch>;

type TeamControlUpdateBody = {
  saveId?: string;
  teamId?: string;
  control?: TeamControlPatch;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  activeOwnerId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * Team-scoped control-settings write (AI automation toggles, notes, strategy lock,
 * display label). Mirrors the ~29 existing gameplay write routes: read fresh server
 * state, authorize per-team ownership, merge only this team's patch onto the freshly-read
 * settings map, persist, notify the room.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as TeamControlUpdateBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const patch = body.control ?? null;

    if (source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !teamId || !patch) {
      return NextResponse.json({ success: false, error: "saveId, teamId and control are required." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) {
      return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    }

    // Stufe 0.3 (Befund B2): Identitaet AUSSERHALB eines Raums kommt serverseitig aus der Sitzung,
    // nie aus `body.activeOwnerId` — siehe Kommentar an `resolveAuthoritativeWriteOwnerId`.
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeContext = {
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "team_control_update",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    } as const;
    let writeAuth = authorizeServerRoomWrite(writeContext);
    // KI-/Passiv-Teams haben keinen menschlichen Besitzer: ihre Automatik-Schalter stellt der Host des Spielstands (Raum-Host bzw. Standard-Besitzer/Ersteller)
    // ein. Das ersetzt den frueheren Ganz-Blob-Weg des Einstellungen-Knopfs (`saveTeamSettings`), den der Kaderschutz am PUT fuer fremde Teams verwirft.
    const vorabEinstellung = buildTeamControlSettingsMap(save.gameState.teams, save.gameState.seasonState.teamControlSettings)[teamId];
    const keinMenschlichesTeam = vorabEinstellung != null && vorabEinstellung.controlMode !== "manual";
    // Delegation aendern: Besitzer des Teams oder Host (Chris, 18.11., F1) — sonst niemand.
    if (patch.delegation !== undefined || keinMenschlichesTeam) {
      writeAuth = authorizeTeamDelegationHostFallback(writeContext, writeAuth);
    }
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });
    }

    // Fresh-read the current settings map and merge only the allowlisted, provided fields —
    // never a client-held snapshot, so a concurrent write from the other player can't be
    // clobbered, and ownership fields can never be smuggled in through this endpoint.
    const settingsMap = buildTeamControlSettingsMap(save.gameState.teams, save.gameState.seasonState.teamControlSettings);
    const currentSettings = settingsMap[teamId];
    if (!currentSettings) {
      return NextResponse.json({ success: false, error: "team_control_settings_not_found" }, { status: 404 });
    }

    const safePatch: Partial<Omit<TeamControlPatch, "delegation">> = {};
    for (const field of PATCHABLE_FIELDS) {
      if (patch[field] !== undefined) {
        (safePatch as Record<string, unknown>)[field] = patch[field];
      }
    }

    let delegationPatch: { delegation?: TeamDelegation | null } = {};
    if (patch.delegation !== undefined) {
      if (patch.delegation === null) {
        delegationPatch = { delegation: null };
      } else {
        const normalized = normalizeTeamDelegationInput(patch.delegation, currentSettings.delegation);
        if (!normalized) {
          return NextResponse.json({ success: false, error: "invalid_delegation" }, { status: 400 });
        }
        delegationPatch = { delegation: normalized };
      }
    }

    const nextSettings = {
      ...currentSettings,
      ...safePatch,
      ...delegationPatch,
      teamId,
      controlMode: currentSettings.controlMode,
      ownerId: currentSettings.ownerId,
      ownerSlot: currentSettings.ownerSlot,
    };

    const nextGameState = withNormalizedTeamControlSettings({
      ...save.gameState,
      seasonState: {
        ...save.gameState.seasonState,
        teamControlSettings: {
          ...settingsMap,
          [teamId]: nextSettings,
        },
      },
    });

    const persisted = persistence.saveSingleplayerState(saveId, nextGameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "team_control_update",
      eventType: "save_updated",
      affectedViews: ["home", "team", "teamSettings"],
      dryRun: false,
      success: true,
    });

    return NextResponse.json({
      success: true,
      saveVersion: persisted.gameState.saveVersion,
      teamControlSettings: persisted.gameState.seasonState.teamControlSettings?.[teamId] ?? null,
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "team_control_update_failed" },
      { status: 500 },
    );
  }
}
