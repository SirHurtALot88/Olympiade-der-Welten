export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveSessionOwnerId } from "@/lib/auth/session";
import { loreGruendeFuer } from "@/lib/beziehungen/lore-beziehungen";
import { werkstattGruendeFuer, werkstattSpruchFuer } from "@/lib/werkstatt/freigabe-ablage";
import { getSeasonDerivations } from "@/lib/foundation/get-season-derivations";
import { baueKarriereSeite } from "@/lib/foundation/spielerprofil-karriere-modell";
import { loreKurzFuer, loreTextFuer } from "@/lib/lore/spieler-lore";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resolveLocalPersistedSave } from "@/lib/persistence/resolve-local-save";

/**
 * Reiter „Karriere“ im Spielerprofil: eine Zeile je Saison samt Stationen und Verletzungen. Serverseitig, weil dem Browser die
 * Schnappschüsse früherer Saisons fehlen. Reines Lesen.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const saveId = searchParams.get("saveId")?.trim() || undefined;
    const playerId = searchParams.get("playerId")?.trim();
    if (!playerId) return NextResponse.json({ ok: false, error: "playerId fehlt." }, { status: 400 });
    const lore = { geschichte: loreTextFuer(playerId), spruch: loreKurzFuer(playerId) ?? werkstattSpruchFuer(playerId), beziehungsGruende: { ...werkstattGruendeFuer(playerId), ...loreGruendeFuer(playerId) } };
    // Nur die Texte, ohne Spielstand: für die Hinweise „Kennt aus deinem Kader“ in Draft und Markt.
    if (searchParams.get("nur") === "lore") return NextResponse.json({ ok: true, lore });
    const resolved = resolveLocalPersistedSave(createPersistenceService(), saveId, await resolveSessionOwnerId());
    if (!resolved) return NextResponse.json({ ok: false, error: "Save could not be resolved.", lore }, { status: 404 });
    const { gameState } = resolved.save;
    const ableitungen = getSeasonDerivations({ gameState, saveId: resolved.save.saveId, seasonId: gameState.season.id });
    // In der Werkstatt geänderte Geschichte: sie steht am Spieler dieses Spiels und geht der gemeinsamen vor.
    const eigene = gameState.players.find((p) => p.id === playerId)?.lore?.text;
    if (eigene) lore.geschichte = eigene;
    const daten = baueKarriereSeite(gameState, playerId, {
      ledger: ableitungen.ledger.pointEntries,
      ratingsById: ableitungen.ratingsById,
      ...lore,
    });
    if (!daten) return NextResponse.json({ ok: false, error: "Spieler nicht gefunden." }, { status: 404 });
    return NextResponse.json({ ok: true, saveId: resolved.save.saveId, daten });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Karriere konnte nicht geladen werden." }, { status: 500 });
  }
}
