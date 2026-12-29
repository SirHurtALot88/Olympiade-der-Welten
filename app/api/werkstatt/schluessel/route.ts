export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { erzeugeSchluessel, loescheSchluessel, schluesselStand } from "@/lib/werkstatt/direkt-schluessel";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";

const verboten = () => NextResponse.json({ ok: false, error: "nur_chris", message: "Nur Chris darf hier etwas ändern." }, { status: 403 });

export async function GET() {
  return (await darfWerkstattAendern()) ? NextResponse.json({ ok: true, ...schluesselStand() }) : verboten();
}

/** Erzeugt den Schlüssel neu; der Klartext steht nur in dieser Antwort. */
export async function POST() {
  if (!(await darfWerkstattAendern())) return verboten();
  return NextResponse.json({ ok: true, klartext: erzeugeSchluessel(), ...schluesselStand() });
}

export async function DELETE() {
  if (!(await darfWerkstattAendern())) return verboten();
  loescheSchluessel();
  return NextResponse.json({ ok: true, ...schluesselStand() });
}
