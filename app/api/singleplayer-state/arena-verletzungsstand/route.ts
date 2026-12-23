export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { baueArenaVerletzungsstandAntwort } from "@/lib/foundation/battle-arena/arena-verletzungsstand-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

/**
 * Wer von den gezeigten Teams ist an diesem Spieltag angeschlagen oder gesperrt? Gerechnet auf dem vollen Spielstand, damit die
 * Arena-Wiedergabe genau das Spiel zeigt, das gewertet wird (s. `arena-verletzungsstand-antwort.ts`).
 * GET ?saveId=…&matchdayId=…&teamId=…&teamId=…
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const saveId = searchParams.get("saveId")?.trim();
  const matchdayIds = searchParams.getAll("matchdayId").map((id) => id.trim()).filter(Boolean);
  const teamIds = searchParams.getAll("teamId").map((id) => id.trim()).filter(Boolean);

  if (!saveId || matchdayIds.length === 0 || teamIds.length === 0) {
    return NextResponse.json({ ok: false, error: "saveId, matchdayId and teamId are required." }, { status: 400 });
  }

  const save = createPersistenceService().getSaveById(saveId);
  if (!save) {
    return NextResponse.json({ ok: false, error: `Save ${saveId} not found.` }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    staende: baueArenaVerletzungsstandAntwort({ gameState: save.gameState, saveId, matchdayIds, teamIds }),
  });
}
