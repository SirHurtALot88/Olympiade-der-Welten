export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { ladeWerkstatt } from "@/lib/werkstatt/ablage";
import { werkstattListen } from "@/lib/werkstatt/listen";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";

/** Die Warteschlange der Spieler-Werkstatt. Anmeldung prüft `proxy.ts`; ansehen darf jeder Angemeldete. */
export async function GET() {
  try {
    return NextResponse.json({ ok: true, darfAendern: await darfWerkstattAendern(), listen: werkstattListen(), ...ladeWerkstatt() });
  } catch (fehler) {
    console.error("werkstatt_laden_fehlgeschlagen", fehler);
    return NextResponse.json({ ok: false, error: "werkstatt_laden_fehlgeschlagen" }, { status: 500 });
  }
}
