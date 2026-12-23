export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { saveLocalLegacyFormCardPlan } from "@/lib/lineups/legacy-lineup-local-service";
import type { LegacyLineupKeyParams } from "@/lib/lineups/legacy-lineup-types";
import { mapSaveResolutionErrorToResponse } from "@/lib/persistence/save-resolution-response";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { parseRoomWriteContextFromRequest } from "@/lib/room/parse-room-write-context";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

function parseKeyParams(request: Request): LegacyLineupKeyParams | null {
  const { searchParams } = new URL(request.url);
  const saveId = searchParams.get("saveId")?.trim() ?? "";
  const seasonId = searchParams.get("seasonId")?.trim() ?? "";
  const matchdayId = searchParams.get("matchdayId")?.trim() ?? "";
  const teamId = searchParams.get("teamId")?.trim() ?? "";

  if (!saveId || !seasonId || !matchdayId || !teamId) {
    return null;
  }

  return { saveId, seasonId, matchdayId, teamId };
}

export async function PUT(request: Request) {
  const params = parseKeyParams(request);
  if (!params) {
    return NextResponse.json({ error: "saveId, seasonId, matchdayId and teamId are required." }, { status: 400 });
  }

  if (new URL(request.url).searchParams.get("source")?.trim() === "prisma") {
    return NextResponse.json({ error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
  }

  const body = (await request.json()) as {
    disciplineSide?: "d1" | "d2";
    disciplineId?: string | null;
    primaryFormCardId?: string | null;
    secondaryFormCardId?: string | null;
    plannedIntensity?: "conserve" | "normal" | "push" | null;
  };
  if (body.disciplineSide !== "d1" && body.disciplineSide !== "d2") {
    return NextResponse.json({ error: "disciplineSide must be d1 or d2." }, { status: 400 });
  }
  // Dreiwertig: fehlendes Feld = "nicht anfassen", `null` = Push-Ziel loeschen.
  // Deshalb `"plannedIntensity" in body` statt eines `?? null`-Fallbacks — sonst
  // wuerde jeder Kartenklick das Push-Ziel derselben Seite mitloeschen.
  const hasPlannedIntensity = Object.prototype.hasOwnProperty.call(body, "plannedIntensity");
  if (
    hasPlannedIntensity &&
    body.plannedIntensity != null &&
    !["conserve", "normal", "push"].includes(body.plannedIntensity)
  ) {
    return NextResponse.json({ error: "plannedIntensity must be conserve, normal, push or null." }, { status: 400 });
  }

  // Stufe 0.3 (Befund B2): Identitaet AUSSERHALB eines Raums kommt serverseitig aus der Sitzung,
  // nie aus der Query — siehe Kommentar an `resolveAuthoritativeWriteOwnerId`.
  const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
  const writeAuth = authorizeServerRoomWrite({
    ...parseRoomWriteContextFromRequest(request),
    saveId: params.saveId,
    teamId: params.teamId,
    action: "formcards",
    source: "sqlite",
    dryRun: false,
    activeOwnerId,
  });
  if (!writeAuth.allowed) {
    return NextResponse.json({ error: writeAuth.reason, warnings: writeAuth.warnings }, { status: writeAuth.status });
  }

  let result;
  try {
    result = saveLocalLegacyFormCardPlan({
      ...params,
      disciplineSide: body.disciplineSide,
      disciplineId: body.disciplineId ?? null,
      primaryFormCardId: body.primaryFormCardId ?? null,
      secondaryFormCardId: body.secondaryFormCardId ?? null,
      ...(hasPlannedIntensity ? { plannedIntensity: body.plannedIntensity ?? null } : {}),
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    const mapped = mapSaveResolutionErrorToResponse(error);
    if (mapped) return mapped;
    throw error;
  }
  if (!result.ok) {
    return NextResponse.json({ errors: result.errors, warnings: result.warnings, plans: result.plans }, { status: 422 });
  }

  notifyRoomGameplayWrite(writeAuth, {
    saveId: params.saveId,
    teamId: params.teamId,
    action: "formcards",
    eventType: "lineup_updated",
    affectedViews: ["home", "lineup", "matchday", "arena"],
    dryRun: false,
    success: true,
  });

  // Die neue Version muss zurueck: sonst speichert der Client wenige Sekunden spaeter mit der alten und bekommt
  // 409 „Save-Konflikt“ fuer seinen eigenen Kartenklick (Spieltest 22.12.).
  const saveVersion = createPersistenceService().getSaveVersionMetadata(params.saveId)?.saveVersion ?? null;

  return NextResponse.json({ source: "sqlite", readOnly: false, plans: result.plans, warnings: result.warnings, saveVersion });
}
