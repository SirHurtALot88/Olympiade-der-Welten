export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { aendereBestand, ladeBestandEintrag } from "@/lib/werkstatt/bestand";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";
import type { WerkstattBestandAktion, WerkstattWerte } from "@/lib/werkstatt/typen";

const AKTIONEN: ReadonlySet<string> = new Set<WerkstattBestandAktion>(["speichern", "freischalten", "original"]);
type Kontext = { params: Promise<{ id: string }> };

/** Ein Spieler zum Ansehen. Reines Lesen. */
export async function GET(_request: Request, { params }: Kontext) {
  try {
    const eintrag = ladeBestandEintrag((await params).id);
    return eintrag ? NextResponse.json({ ok: true, eintrag }) : NextResponse.json({ ok: false, error: "nicht_gefunden" }, { status: 404 });
  } catch (fehler) {
    console.error("werkstatt_bestand_fehlgeschlagen", fehler);
    return NextResponse.json({ ok: false, error: "werkstatt_bestand_fehlgeschlagen" }, { status: 500 });
  }
}

/** Änderung speichern, für neue Spiele freischalten oder das Original zurückholen. Nie ein Spielstand. */
export async function POST(request: Request, { params }: Kontext) {
  if (!(await darfWerkstattAendern())) {
    return NextResponse.json({ ok: false, error: "nur_chris", message: "Nur Chris darf hier etwas ändern." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { aktion?: unknown; werte?: WerkstattWerte } | null;
  if (!body || typeof body.aktion !== "string" || !AKTIONEN.has(body.aktion)) {
    return NextResponse.json({ ok: false, error: "anfrage_ungueltig" }, { status: 400 });
  }
  try {
    const ergebnis = aendereBestand((await params).id, body.aktion as WerkstattBestandAktion, body.werte, "chris");
    return ergebnis.ok
      ? NextResponse.json({ ok: true, eintrag: ergebnis.eintrag })
      : NextResponse.json({ ok: false, error: "nicht_gespeichert", fehler: ergebnis.fehler }, { status: ergebnis.status });
  } catch (grund) {
    console.error("werkstatt_bestand_speichern_fehlgeschlagen", grund);
    return NextResponse.json({ ok: false, error: "werkstatt_bestand_speichern_fehlgeschlagen" }, { status: 500 });
  }
}
