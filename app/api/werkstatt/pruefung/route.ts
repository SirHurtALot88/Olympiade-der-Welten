export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { aendereEintrag, istGueltigeWerkstattId } from "@/lib/werkstatt/ablage";
import { aendereEigene, EIGEN_ID } from "@/lib/werkstatt/eigene";
import { mitFreigabe } from "@/lib/werkstatt/freigabe";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";
import type { WerkstattAktion, WerkstattWerte } from "@/lib/werkstatt/typen";

const AKTIONEN: ReadonlySet<string> = new Set<WerkstattAktion>(["speichern", "geprueft", "zurueckstellen", "oeffnen", "zuruecksetzen"]);

/** Chris' Änderungen und Prüfstatus. Schreibt nur die Werkstatt-Ablage, nie einen Spielstand. */
export async function POST(request: Request) {
  if (!(await darfWerkstattAendern())) {
    return NextResponse.json({ ok: false, error: "nur_chris", message: "Nur Chris darf hier etwas ändern." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as
    | { id?: unknown; aktion?: unknown; werte?: WerkstattWerte; name?: unknown }
    | null;
  if (!body || !istGueltigeWerkstattId(body.id) || typeof body.aktion !== "string" || !AKTIONEN.has(body.aktion)) {
    return NextResponse.json({ ok: false, error: "anfrage_ungueltig" }, { status: 400 });
  }
  try {
    const aktion = body.aktion as WerkstattAktion;
    // Den Namen ändern nur selbst angelegte Figuren; Vorschläge behalten Ramonas Fassung.
    const ergebnis = EIGEN_ID.test(body.id)
      ? aendereEigene(body.id, aktion, body, "chris")
      : aendereEintrag(body.id, aktion, body.werte, "chris");
    return ergebnis.ok
      ? NextResponse.json({ ok: true, eintrag: mitFreigabe(ergebnis.eintrag) })
      : NextResponse.json({ ok: false, error: "nicht_gespeichert", fehler: ergebnis.fehler }, { status: ergebnis.status });
  } catch (grund) {
    console.error("werkstatt_speichern_fehlgeschlagen", grund);
    return NextResponse.json({ ok: false, error: "werkstatt_speichern_fehlgeschlagen" }, { status: 500 });
  }
}
