export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { pflichtKartenAufSpielstand } from "@/lib/ai/pflichtkarten";
import type { LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import type { LegacyLineupEntryInput } from "@/lib/lineups/legacy-lineup-types";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

/** Nur Vorschlag (schreibt nichts): die heute fälligen Minuskarten für die gezeigte Aufstellung dieses Teams. */
export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const [saveId, seasonId, matchdayId, teamId] = ["saveId", "seasonId", "matchdayId", "teamId"].map(
    (name) => searchParams.get(name)?.trim() ?? "",
  );
  if (!saveId || !seasonId || !matchdayId || !teamId) {
    return NextResponse.json({ error: "saveId, seasonId, matchdayId and teamId are required." }, { status: 400 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    entries?: LegacyLineupEntryInput[];
    modifiers?: LineupDraftModifiers;
  };
  const save = createPersistenceService().getSaveById(saveId);
  if (!save) return NextResponse.json({ error: "save_not_found" }, { status: 404 });
  return NextResponse.json(
    pflichtKartenAufSpielstand({
      gameState: save.gameState,
      params: { saveId, seasonId, matchdayId, teamId },
      entries: body.entries ?? [],
      modifiers: body.modifiers,
    }),
  );
}
