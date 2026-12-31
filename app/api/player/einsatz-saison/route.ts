export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveSessionOwnerId } from "@/lib/auth/session";
import { baueAltSaison } from "@/lib/foundation/spielerprofil-einsatz-saison-alt";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resolveLocalPersistedSave } from "@/lib/persistence/resolve-local-save";
import { getDatabase } from "@/lib/persistence/sqlite";

/** Einsätze eines Spielers in EINER abgeschlossenen Saison (Reiter „Leistung“): `?saveId=&playerId=&seasonId=[&teamId=&nebel=0&nebelBreite=]`. Nur lesend; ohne `nebel=0` gilt der Scouting-Nebel. */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const saveId = searchParams.get("saveId")?.trim() ?? "";
    const playerId = searchParams.get("playerId")?.trim() ?? "";
    const saisonId = searchParams.get("seasonId")?.trim() ?? "";
    if (!saveId || !playerId || !saisonId) return NextResponse.json({ error: "saveId, playerId and seasonId are required." }, { status: 400 });

    const save = resolveLocalPersistedSave(createPersistenceService(), saveId, await resolveSessionOwnerId())?.save;
    // Kein stiller Rueckfall auf den aktiven Spielstand: sonst zeigte die Seite die Geschichte eines anderen Spiels.
    if (!save || (saveId !== "active" && saveId !== "current" && save.saveId !== saveId)) return NextResponse.json({ error: "save_not_found" }, { status: 404 });
    if (saisonId === save.gameState.season.id) return NextResponse.json({ error: "laufende_saison" }, { status: 400 });

    const breite = Number(searchParams.get("nebelBreite") ?? 10);
    return NextResponse.json(
      baueAltSaison({
        gameState: save.gameState,
        db: getDatabase(),
        saveId: save.saveId,
        playerId,
        saisonId,
        betrachterTeamId: searchParams.get("teamId"),
        nebel: searchParams.get("nebel") !== "0",
        nebelBreite: breite === 0 || breite === 5 ? breite : 10,
      }),
    );
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "einsatz_saison_failed" }, { status: 500 });
  }
}
