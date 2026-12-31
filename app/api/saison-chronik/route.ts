export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveSessionOwnerId } from "@/lib/auth/session";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resolveLocalPersistedSave } from "@/lib/persistence/resolve-local-save";
import { leseSaisonChronik, OEFFENTLICHE_ARTEN } from "@/lib/persistence/saison-chronik";
import { getDatabase } from "@/lib/persistence/sqlite";

/** Vergangene Saisons nachschlagen: `?saveId=&art=[&seasonId=&playerId=&teamId=&disciplineId=]`. Nur lesend. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const wert = (name: string) => searchParams.get(name)?.trim() || undefined;
  const art = wert("art");
  // Nur, was jeder im Spiel sehen darf: Werte, Potenzial, Angebote und Vorstand bleiben hinter dem Nebel.
  if (!art || !OEFFENTLICHE_ARTEN.has(art)) {
    return NextResponse.json({ error: "art_unbekannt", arten: [...OEFFENTLICHE_ARTEN] }, { status: 400 });
  }
  const verlangt = wert("saveId");
  const save = resolveLocalPersistedSave(createPersistenceService(), verlangt, await resolveSessionOwnerId())?.save;
  // Kein stiller Rueckfall auf den aktiven Spielstand: sonst zeigte die Seite die Geschichte eines anderen Spiels.
  if (!save || (verlangt && verlangt !== "active" && verlangt !== "current" && save.saveId !== verlangt)) return NextResponse.json({ error: "save_not_found" }, { status: 404 });
  return NextResponse.json(
    leseSaisonChronik(getDatabase(), save.saveId, {
      art,
      seasonId: wert("seasonId"),
      playerId: wert("playerId"),
      teamId: wert("teamId"),
      disciplineId: wert("disciplineId"),
    }),
  );
}
