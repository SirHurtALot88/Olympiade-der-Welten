export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { BILD_HOECHSTENS_BYTES, setzeAusschnitt, speichereBild, type EigenErgebnis } from "@/lib/werkstatt/eigene";
import { mitFreigabe } from "@/lib/werkstatt/freigabe";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";

type Kontext = { params: Promise<{ id: string }> };

const nurChris = () => NextResponse.json({ ok: false, error: "nur_chris", message: "Nur Chris darf hier etwas ändern." }, { status: 403 });
const antwort = (e: EigenErgebnis) =>
  e.ok
    ? NextResponse.json({ ok: true, eintrag: mitFreigabe(e.eintrag) })
    : NextResponse.json({ ok: false, error: "nicht_gespeichert", fehler: e.fehler }, { status: e.status });
const kaputt = (grund: unknown) => {
  console.error("werkstatt_bild_fehlgeschlagen", grund);
  return NextResponse.json({ ok: false, error: "werkstatt_bild_fehlgeschlagen" }, { status: 500 });
};

/** Bild hochladen (Feld `bild`). Verkleinern und Gesichtsausschnitt macht der Server. */
export async function POST(request: Request, { params }: Kontext) {
  if (!(await darfWerkstattAendern())) return nurChris();
  const datei = (await request.formData().catch(() => null))?.get("bild");
  if (!(datei instanceof Blob) || datei.size > BILD_HOECHSTENS_BYTES) {
    return NextResponse.json({ ok: false, error: "bild_fehlt_oder_zu_gross", fehler: ["Bild fehlt oder ist größer als 20 MB"] }, { status: 400 });
  }
  try {
    return antwort(await speichereBild((await params).id, Buffer.from(await datei.arrayBuffer())));
  } catch (grund) {
    return kaputt(grund);
  }
}

/** Neuer Gesichtsausschnitt für die kleine Vorschau. */
export async function PATCH(request: Request, { params }: Kontext) {
  if (!(await darfWerkstattAendern())) return nurChris();
  try {
    return antwort(await setzeAusschnitt((await params).id, await request.json().catch(() => null)));
  } catch (grund) {
    return kaputt(grund);
  }
}
