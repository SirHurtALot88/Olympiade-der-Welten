export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { zaehleOffene } from "@/lib/werkstatt/bestand";
import { ladeAlles } from "@/lib/werkstatt/eigene";
import { mitFreigabe } from "@/lib/werkstatt/freigabe";
import { leseFreigaben } from "@/lib/werkstatt/freigabe-ablage";
import { werkstattListen } from "@/lib/werkstatt/listen";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";

/** Die Warteschlange der Spieler-Werkstatt. Anmeldung prüft `proxy.ts`; ansehen darf jeder Angemeldete. */
export async function GET() {
  try {
    const { eintraege, abgelehnt } = ladeAlles();
    const freigaben = leseFreigaben();
    return NextResponse.json({ ok: true, darfAendern: await darfWerkstattAendern(), listen: werkstattListen(), eintraege: eintraege.map((e) => mitFreigabe(e, freigaben)), abgelehnt, offenImSpiel: zaehleOffene() });
  } catch (fehler) {
    console.error("werkstatt_laden_fehlgeschlagen", fehler);
    return NextResponse.json({ ok: false, error: "werkstatt_laden_fehlgeschlagen" }, { status: 500 });
  }
}
