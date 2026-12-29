export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { datenAusText, DIREKT_HOECHSTENS_BYTES, legeAusDatenAb } from "@/lib/werkstatt/direkt";
import { uebertrageWerkstattOptik } from "@/lib/werkstatt/optik";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";

/** „Aus Text einfügen“: Chris kopiert die Daten selbst hinein. Dieselbe Prüfung wie die Schnittstelle. */
export async function POST(request: Request) {
  if (!(await darfWerkstattAendern())) {
    return NextResponse.json({ ok: false, error: "nur_chris", message: "Nur Chris darf hier etwas ändern." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  if (typeof body?.text !== "string" || body.text.length > DIREKT_HOECHSTENS_BYTES) {
    return NextResponse.json({ ok: false, fehler: ["Kein Text oder zu lang."] }, { status: 400 });
  }
  let daten: unknown;
  try {
    daten = datenAusText(body.text);
  } catch {
    return NextResponse.json({ ok: false, fehler: ["Das lässt sich nicht lesen. Bitte den ganzen Block von { bis } kopieren."] }, { status: 400 });
  }
  try {
    const ergebnis = await legeAusDatenAb(daten);
    if (ergebnis.ok) uebertrageWerkstattOptik();
    return NextResponse.json(ergebnis, { status: ergebnis.ok ? 200 : ergebnis.status });
  } catch (grund) {
    console.error("werkstatt_einfuegen_fehlgeschlagen", grund);
    return NextResponse.json({ ok: false, fehler: ["Nicht gespeichert."] }, { status: 500 });
  }
}
