export const dynamic = "force-dynamic";

import { ergaenzeVorstandsStaende } from "@/lib/board/vorstand-staende-ergaenzen";
import { NextResponse } from "next/server";

import {
  applyNewGameSetup,
  previewNewGameSetup,
  type NewGamePresetId,
} from "@/lib/game/new-game-setup-service";
import type { LeagueTier } from "@/lib/season/league-split";
import type { DelegationStufe, GameMode } from "@/lib/data/olyDataTypes";
import { isAuthEnabled } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/session";
import { istKiStufe } from "@/lib/resolve/ki-stufen";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { kickoffLeagueSetupDraft } from "@/lib/game/league-setup-draft-service";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert, isDelegationStufe, normalizeDelegationTeamWahl, type DelegationTeamWahl } from "@/lib/foundation/team-delegation";

type NewGameRequestBody = {
  presetId?: NewGamePresetId;
  // Battle-Mode-Spielmodus-Wahl (docs/design/battle-mode-spielmodus-plan.md, Abschnitt 2.3).
  // Kommt seit PR 4 aus dem Kachel-Umschalter oben im Anlege-Assistenten
  // (`data-testid="new-game-mode-picker"`), Default "manager".
  gameMode?: GameMode;
  chrisTeamIds?: string[];
  frankyTeamIds?: string[];
  // Ramona, dritte Spielerin (18.11.), optional. Ihre Teams starten in der Halbautomatik.
  ramonaTeamIds?: string[];
  // Optionale, im Anlege-Assistenten umstellbare Liga-1/2-Zuordnung (s. Kommentar an
  // `leagueByTeamId` in lib/game/new-game-setup-service.ts). Nur in Battle Mode wirksam, und nur,
  // wenn sie fuer die 32 Teams dieses neuen Saves gueltig ist -- sonst automatische Zuteilung.
  leagueByTeamId?: Record<string, LeagueTier>;
  // Delegationsstufe je Mensch und Fog of War (30.11., neuer Start-Weg). Unbekannte Werte werden in `normalizeBody` verworfen.
  delegationByOwner?: Partial<Record<"chris" | "franky" | "ramona", DelegationStufe>>;
  // Delegation je Team (31.12.): Stufe plus abweichende Bereiche, geht der Stufe je Mensch vor.
  delegationByTeam?: Record<string, DelegationTeamWahl>;
  scoutingNebelAus?: boolean;
  kiStufe?: string;
  sandbox?: boolean;
  saveName?: string;
  dryRun?: boolean;
  confirmToken?: string | null;
  /** Von der Seite einmal gewürfelt, damit die General Manager bei der Teamwahl schon feststehen. */
  gmSaat?: string;
};

function normalizeDelegationByOwner(roh: NewGameRequestBody["delegationByOwner"]) {
  const out: Partial<Record<"chris" | "franky" | "ramona", DelegationStufe>> = {};
  for (const wer of ["chris", "franky", "ramona"] as const) {
    const wert = roh?.[wer];
    if (isDelegationStufe(wert)) out[wer] = wert;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeDelegationByTeam(roh: NewGameRequestBody["delegationByTeam"]) {
  if (!roh || typeof roh !== "object") return undefined;
  const out: Record<string, DelegationTeamWahl> = {};
  for (const [teamId, eintrag] of Object.entries(roh)) {
    const wahl = normalizeDelegationTeamWahl(eintrag);
    if (wahl) out[teamId] = wahl;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeBody(body: NewGameRequestBody) {
  return {
    presetId: body.presetId ?? "solo_1",
    // Default "manager", nicht `undefined`, damit Preview und Create garantiert denselben Wert
    // sehen -- derselbe Grund, aus dem `presetId` hier schon einen Default bekommt.
    gameMode: body.gameMode === "battle" ? "battle" : ("manager" as GameMode),
    chrisTeamIds: body.chrisTeamIds,
    frankyTeamIds: body.frankyTeamIds,
    ramonaTeamIds: body.ramonaTeamIds,
    leagueByTeamId: body.leagueByTeamId,
    delegationByOwner: normalizeDelegationByOwner(body.delegationByOwner),
    delegationByTeam: normalizeDelegationByTeam(body.delegationByTeam),
    scoutingNebelAus: body.scoutingNebelAus === true,
    kiStufe: istKiStufe(body.kiStufe) ? body.kiStufe : undefined,
    sandbox: Boolean(body.sandbox),
    saveName: body.saveName,
    confirmToken: body.confirmToken,
    gmSaat: typeof body.gmSaat === "string" && /^[a-z0-9-]{4,64}$/i.test(body.gmSaat) ? body.gmSaat : undefined,
  };
}

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const source = searchParams.get("source")?.trim();
  if (source === "prisma") {
    return NextResponse.json(
      {
        error: "Prisma/Supabase mode is read-only for New Game setup.",
      },
      { status: 409 },
    );
  }

  // Parse + preview live INSIDE the try below. They used to run unguarded here, so a malformed
  // body (`request.json()` throwing) or any error inside `previewNewGameSetup` escaped as an
  // uncaught 500 — Next then answers with an HTML error page, `response.json()` on the client
  // throws, and the only thing the user ever saw was the opaque
  // "New-Game-Setup konnte nicht geladen werden." catch-all. Wrapping them means the real reason
  // reaches the UI as a proper JSON `error` string instead.
  try {
    let body: NewGameRequestBody;
    try {
      body = (await request.json()) as NewGameRequestBody;
    } catch {
      return NextResponse.json({ error: "Ungültiger Anfrage-Body (kein JSON)." }, { status: 400 });
    }
    const input = normalizeBody(body);

    if (body.dryRun !== false) {
      return NextResponse.json({
        preview: previewNewGameSetup(input),
      });
    }

    // Per-user active-save scoping: with auth on, the new game becomes active for the acting
    // user only (their pointer), leaving the other player's active save untouched. Auth off ->
    // ownerId null -> unchanged global activate.
    const ownerId = isAuthEnabled() ? (await getSessionUser())?.ownerId ?? null : null;
    const persistence = createPersistenceService();
    const result = applyNewGameSetup(input, persistence, { ownerId });

    // Every team (the caller's own plus every AI/passive team) is created with an EMPTY roster —
    // matchdays cannot resolve until each team has a roster/lineup. Runs through the SHARED
    // league-setup-draft-service (also used by the `fresh-season-1` quick-action in
    // app/api/singleplayer-state/route.ts and by `startRoom` in lib/room/room-store.ts) — same
    // detached background draft, same "in_progress"/"ready"/"failed" status contract.
    const setupSaveId = result.save.saveId;
    const setupSeasonId = result.preview.seasonSetup.seasonId;
    // Exclude every HUMAN team from the draft. Unlike the `fresh-season-1` quick-action (which has
    // no human team, so its whole-league draft is harmless), the "Neues Spiel" wizard hands one or
    // more teams to Chris/Franky (controlMode "manual", humanControlled true) — those players draft
    // their own squad, so their team ids must never reach `runAiPicksExecutePreview`.
    //
    // DELEGIERTER DRAFT (18.11., docs/design/mehrspieler-delegation-18-11.md): ein menschliches
    // Team, dessen Draft an die KI delegiert ist (Bereich „draft: ki“, z. B. Voll KI), pickt hier mit der Liga
    // mit — dieselben Regeln wie fuer KI-Teams. Chris' Regel vom 19.08. („keiner von uns soll
    // seinen Kader per KI füllen“) bleibt fuer jedes Team mit `draft: "selbst"` unberuehrt.
    // Frisch aus der Persistenz gelesen; fehlt der Stand (Test-Doubles), gilt jedes Team als „selbst“.
    const nachAnlage = persistence.getSaveById?.(setupSaveId)?.gameState;
    const settingsNachAnlage = nachAnlage
      ? buildTeamControlSettingsMap(nachAnlage.teams, nachAnlage.seasonState?.teamControlSettings)
      : {};
    const humanTeamIds = [
      ...result.preview.chrisTeamIds,
      ...result.preview.frankyTeamIds,
      ...(result.preview.ramonaTeamIds ?? []),
    ].filter((teamId) => !isBereichDelegiert(settingsNachAnlage[teamId], "draft"));
    // Ziele und Vertrauen aller Teams von Anfang an auf dem Server (Nebel-Kasse: der Browser schreibt fremde Staende nicht mehr).
    if (nachAnlage) {
      try {
        persistence.saveSingleplayerState(setupSaveId, ergaenzeVorstandsStaende(nachAnlage));
      } catch (fehler) {
        // Nie das Anlegen verhindern: der PUT ergaenzt fehlende Staende ohnehin (siehe singleplayer-state).
        console.warn("[new-game] Vorstandsstaende nicht ergaenzt:", fehler instanceof Error ? fehler.message : fehler);
      }
    }
    kickoffLeagueSetupDraft({
      persistence,
      saveId: setupSaveId,
      seasonId: setupSeasonId,
      excludeTeamIds: humanTeamIds,
      logPrefix: "[new-game]",
    });

    return NextResponse.json({ result });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "new_game_setup_failed",
      },
      { status: 409 },
    );
  }
}
