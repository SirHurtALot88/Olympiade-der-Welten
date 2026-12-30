export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { istGueltigeWerkstattId } from "@/lib/werkstatt/ablage";
import { ladeAlles } from "@/lib/werkstatt/eigene";
import { mitFreigabe, schalteFrei } from "@/lib/werkstatt/freigabe";
import { zuruecknehmen } from "@/lib/werkstatt/freigabe-ablage";
import { uebertrageWerkstattOptik } from "@/lib/werkstatt/optik";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";

/** Freischalten für neue Spiele bzw. zurücknehmen. Schreibt nur die Freigabe-Ablage, nie einen Spielstand. */
export async function POST(request: Request) {
  if (!(await darfWerkstattAendern())) {
    return NextResponse.json({ ok: false, error: "nur_chris", message: "Nur Chris darf hier etwas ändern." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { id?: unknown; aktion?: unknown } | null;
  if (!body || !istGueltigeWerkstattId(body.id) || (body.aktion !== "freischalten" && body.aktion !== "zuruecknehmen")) {
    return NextResponse.json({ ok: false, error: "anfrage_ungueltig" }, { status: 400 });
  }
  try {
    if (body.aktion === "freischalten") {
      const ergebnis = schalteFrei(body.id, "chris");
      if (ergebnis.ok) uebertrageWerkstattOptik();
      return ergebnis.ok
        ? NextResponse.json({ ok: true, eintrag: ergebnis.eintrag })
        : NextResponse.json({ ok: false, error: "nicht_freigeschaltet", fehler: ergebnis.fehler }, { status: ergebnis.status });
    }
    zuruecknehmen(body.id);
    const eintrag = ladeAlles().eintraege.find((e) => e.id === body.id);
    return eintrag
      ? NextResponse.json({ ok: true, eintrag: mitFreigabe(eintrag) })
      : NextResponse.json({ ok: false, error: "nicht_gefunden" }, { status: 404 });
  } catch (grund) {
    console.error("werkstatt_freigabe_fehlgeschlagen", grund);
    return NextResponse.json({ ok: false, error: "werkstatt_freigabe_fehlgeschlagen" }, { status: 500 });
  }
}
