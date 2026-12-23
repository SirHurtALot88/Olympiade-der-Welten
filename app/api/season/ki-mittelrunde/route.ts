export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { leseFortschritt, mittelRundeOffen } from "@/lib/ai/ki-mittelrunde";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

/** Fortschritt der KI-Einkaufsrunde zur Saisonmitte („23 von 38 Klubs“). Nur lesend. */
export async function GET(request: Request) {
  const saveId = new URL(request.url).searchParams.get("saveId")?.trim();
  if (!saveId) return NextResponse.json({ error: "saveId is required." }, { status: 400 });
  // Laeuft die Runde, reicht der Vermerk im Prozess: nach jeder Buchung den ganzen Spielstand zu lesen kostete die Runde und den Server Sekunden.
  const fortschritt = leseFortschritt(saveId);
  if (fortschritt) return NextResponse.json({ offen: true, fortschritt });
  const save = createPersistenceService().getSaveById(saveId);
  if (!save) return NextResponse.json({ error: "save_not_found" }, { status: 404 });
  return NextResponse.json({ offen: mittelRundeOffen(save.gameState), fortschritt: null });
}
