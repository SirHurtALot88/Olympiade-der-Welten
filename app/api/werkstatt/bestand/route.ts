export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { listeBestand } from "@/lib/werkstatt/bestand";
import { hatRamonaOriginale } from "@/lib/werkstatt/ramona-bestand";

/** Alle Spieler, die schon im Spiel sind, für die Auswahlliste. Anmeldung prüft `proxy.ts`. Reines Lesen. */
export async function GET() {
  try {
    return NextResponse.json({ ok: true, spieler: listeBestand(), originale: hatRamonaOriginale() });
  } catch (fehler) {
    console.error("werkstatt_bestand_fehlgeschlagen", fehler);
    return NextResponse.json({ ok: false, error: "werkstatt_bestand_fehlgeschlagen" }, { status: 500 });
  }
}
