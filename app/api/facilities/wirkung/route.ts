export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { berechneGebaeudeWirkung, istTrainingsgebaeude, type GebaeudeWirkungAntwort } from "@/lib/facilities/gebaeude-wirkung";
import { SPECIALIST_WING_VARIANTS, type SpecialistWingVariant } from "@/lib/facilities/facility-catalog";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

/**
 * Wirkung eines Trainingsgebäudes auf den Kader (Gebäudeseite, nur Lesen). Die Rechnung dauert je Gebäude um eine halbe Sekunde, darum wird das Ergebnis
 * bis zur nächsten Änderung am Spielstand gemerkt. Nur für Teams, die ein Mensch führt: die Gründe („Potenzial erreicht“) verraten sonst Fremdes.
 */
const MERK_GRENZE = 120;
const gemerkt = new Map<string, { stand: string; antwort: GebaeudeWirkungAntwort }>();

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const saveId = searchParams.get("saveId")?.trim() ?? "";
    const teamId = searchParams.get("teamId")?.trim() ?? "";
    const facilityId = searchParams.get("facilityId")?.trim() ?? "";
    const roh = searchParams.get("variante")?.trim() ?? "";
    const variante = Object.prototype.hasOwnProperty.call(SPECIALIST_WING_VARIANTS, roh) ? (roh as SpecialistWingVariant) : null;
    if (!saveId || !teamId || !istTrainingsgebaeude(facilityId)) {
      return NextResponse.json({ error: "saveId, teamId and a training facilityId are required." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const meta = persistence.getSaveVersionMetadata(saveId);
    if (!meta) return NextResponse.json({ error: "save_not_found" }, { status: 404 });
    const stand = meta.contentSignature ?? `${meta.saveVersion ?? 0}:${meta.updatedAt ?? ""}`;
    const schluessel = [meta.saveId, teamId, facilityId, variante ?? ""].join("|");
    const treffer = gemerkt.get(schluessel);
    if (treffer && treffer.stand === stand) return NextResponse.json(treffer.antwort);

    const save = persistence.getSaveById(meta.saveId);
    if (!save) return NextResponse.json({ error: "save_not_found" }, { status: 404 });
    if (!save.gameState.teams.some((t) => t.teamId === teamId)) return NextResponse.json({ error: "team_not_found" }, { status: 404 });
    if (getTeamControlSettings(save.gameState, teamId)?.controlMode === "ai") {
      return NextResponse.json({ error: "local_team_not_owned_or_ai_controlled" }, { status: 403 });
    }

    const antwort = berechneGebaeudeWirkung({ gameState: save.gameState, teamId, facilityId, variante });
    gemerkt.delete(schluessel);
    gemerkt.set(schluessel, { stand, antwort });
    if (gemerkt.size > MERK_GRENZE) gemerkt.delete(gemerkt.keys().next().value as string);
    return NextResponse.json(antwort);
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    const message = error instanceof Error ? error.message : "Wirkung konnte nicht gerechnet werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
