export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { loescheEigene } from "@/lib/werkstatt/eigene";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";

/** Blendet eine selbst angelegte Figur aus. Die Daten bleiben auf dem Server liegen. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await darfWerkstattAendern())) {
    return NextResponse.json({ ok: false, error: "nur_chris", message: "Nur Chris darf hier etwas ändern." }, { status: 403 });
  }
  try {
    return loescheEigene((await params).id)
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ ok: false, error: "nicht_gefunden" }, { status: 404 });
  } catch (grund) {
    console.error("werkstatt_loeschen_fehlgeschlagen", grund);
    return NextResponse.json({ ok: false, error: "werkstatt_loeschen_fehlgeschlagen" }, { status: 500 });
  }
}
