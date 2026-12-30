import { NextResponse } from "next/server";

import { kreditAngeboteWieBeimBuchen } from "@/lib/finance/kredit-angebote";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

/** Kredit-Angebote auf dem vollen Spielstand (nur lesen). Begründung: `lib/finance/kredit-angebote.ts`. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const saveId = params.get("saveId")?.trim() ?? "";
  const teamId = params.get("teamId")?.trim() ?? "";
  const betrag = Number(params.get("betrag"));
  const laufzeit = Number(params.get("laufzeit"));
  if (!saveId || !teamId || !(betrag > 0) || !Number.isFinite(laufzeit)) {
    return NextResponse.json({ ok: false, reason: "missing_fields" }, { status: 400 });
  }
  const save = createPersistenceService().getSaveById(saveId);
  if (!save) return NextResponse.json({ ok: false, reason: "save_not_found" }, { status: 404 });
  return NextResponse.json({ ok: true, angebote: kreditAngeboteWieBeimBuchen(save.gameState, teamId, betrag, laufzeit) });
}
