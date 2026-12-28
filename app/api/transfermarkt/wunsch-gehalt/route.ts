export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { angebotPaketFuer } from "@/lib/market/angebot-vorgang";
import { wunschGehaelterFuer } from "@/lib/market/transfermarkt-local-service";

/** Hoechstens so viele Spieler je Aufruf (rund 3 ms je Spieler): die Marktliste holt den Pool in Portionen. */
const HOECHSTENS = 200;

/** Nur lesen: das Gehalt zum Wunschvertrag je Spieler (`ids` mit Komma), fuer die Marktliste (`wunschGehaelterFuer`). */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const saveId = searchParams.get("saveId")?.trim() ?? "";
  const teamId = searchParams.get("teamId")?.trim() ?? "";
  const playerIds = (searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, HOECHSTENS);
  if (!saveId || !teamId || !playerIds.length) {
    return NextResponse.json({ error: "saveId, teamId und ids sind nötig.", gehaelter: {} }, { status: 400 });
  }
  try {
    // „Zu haben“: was der Standardvertrag beim Kauf dieses einen Spielers bucht (Gehalt, Laufzeit, Handgeld).
    if (searchParams.get("standard") === "1") {
      const gameState = createPersistenceService().getSaveById(saveId)?.gameState;
      const paket = gameState ? angebotPaketFuer(gameState, saveId, teamId, playerIds[0]!, Number(searchParams.get("preis")) || 0) : null;
      return NextResponse.json({ standard: paket ? { gehalt: paket.gehalt, laufzeit: paket.laufzeit, handgeld: paket.handgeld } : null });
    }
    return NextResponse.json({ gehaelter: wunschGehaelterFuer({ saveId, teamId, playerIds }) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gehälter konnten nicht berechnet werden.", gehaelter: {} }, { status: 400 });
  }
}
