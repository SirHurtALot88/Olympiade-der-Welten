export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { werkstattListen } from "@/lib/werkstatt/listen";
import { pruefeWerte } from "@/lib/werkstatt/pruefung";
import { rechneVorschlag } from "@/lib/werkstatt/rechnung";
import type { WerkstattWerte } from "@/lib/werkstatt/typen";

/** Marktwert und Gehalt zu den gerade eingestellten Werten. Rechnet nur, speichert nichts. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { werte?: WerkstattWerte } | null;
  if (!body?.werte?.className || !body.werte.race) return NextResponse.json({ ok: false, error: "werte_fehlen" }, { status: 400 });
  // Als Entwurf geprüft: eine eigene Figur rechnet schon, bevor alles ausgefüllt ist.
  const fehler = pruefeWerte(body.werte, werkstattListen(), { entwurf: true });
  // Zu viele Einträge oder ein Widerspruch verhindern das Rechnen nicht, unbekannte Werte schon.
  const hart = fehler.filter((f) => f.includes("gibt es im Spiel nicht") || f.startsWith("Wert ") || f.startsWith("Unbekannte") || f.includes("Listen"));
  if (hart.length) return NextResponse.json({ ok: false, error: "werte_ungueltig", fehler: hart }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, rechnung: rechneVorschlag(body.werte), fehler });
  } catch (grund) {
    console.error("werkstatt_rechnung_fehlgeschlagen", grund);
    return NextResponse.json({ ok: false, error: "werkstatt_rechnung_fehlgeschlagen" }, { status: 500 });
  }
}
