export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { baueAusgabe } from "@/lib/zeitung/ausgabe";
import { redigiere } from "@/lib/zeitung/redaktion";

/**
 * Der Arenabote (22.12.): eine Ausgabe der Liga-Zeitung, fuer alle Mitspieler dieselbe. Nur lesen; eingefroren wird beim
 * Spieltagswechsel (`lib/zeitung/archiv.ts`). Ohne passenden Spielstand wird keiner angelegt.
 * Texte von Claude (`lib/zeitung/redaktion.ts`): gespeicherte werden eingesetzt, fehlende im Hintergrund geschrieben.
 */
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const saveId = params.get("saveId")?.trim() ?? "";
    const nrText = params.get("nr");
    const nr = nrText == null ? undefined : Number(nrText);
    if (!saveId || (nr !== undefined && !Number.isInteger(nr))) {
      return NextResponse.json({ ok: false, reason: "saveId is required." }, { status: 400 });
    }
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found" }, { status: 404 });
    const { ausgabe, schreibt } = redigiere(persistence, save.gameState, saveId, baueAusgabe(save.gameState, { saveId, nr }));
    // Die Fakten je Meldung braucht nur der Textschreiber auf dem Server.
    const meldungen = ausgabe.meldungen.map(({ fakten: _fakten, ...m }) => m);
    return NextResponse.json({ ok: true, ausgabe: { ...ausgabe, meldungen }, ...(schreibt ? { schreibt } : {}) });
  } catch (error) {
    console.error("[zeitung]", error);
    return NextResponse.json({ ok: false, reason: "zeitung_failed" }, { status: 500 });
  }
}
