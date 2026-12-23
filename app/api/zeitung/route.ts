export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { baueAusgabe } from "@/lib/zeitung/ausgabe";

/**
 * Der Arenabote (22.12.): eine Ausgabe der Liga-Zeitung, aus dem vollen Spielstand gebaut. Nur lesen, nichts wird gespeichert;
 * dieselbe Anfrage liefert dieselbe Ausgabe. Ohne passenden Spielstand wird keiner angelegt.
 */
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const saveId = params.get("saveId")?.trim() ?? "";
    const teamId = params.get("teamId")?.trim() ?? "";
    const nrText = params.get("nr");
    const nr = nrText == null ? undefined : Number(nrText);
    if (!saveId || !teamId || (nr !== undefined && !Number.isInteger(nr))) {
      return NextResponse.json({ ok: false, reason: "saveId and teamId are required." }, { status: 400 });
    }
    const save = createPersistenceService().getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found" }, { status: 404 });
    return NextResponse.json({ ok: true, ausgabe: baueAusgabe(save.gameState, { saveId, teamId, nr }) });
  } catch (error) {
    console.error("[zeitung]", error);
    return NextResponse.json({ ok: false, reason: "zeitung_failed" }, { status: 500 });
  }
}
