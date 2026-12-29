export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { speichereRamonaOriginale } from "@/lib/werkstatt/ramona-bestand";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";

const HOECHSTENS_BYTES = 3 * 1024 * 1024;

const abgelehnt = (status: number, fehler: string) => NextResponse.json({ ok: false, error: "nicht_gespeichert", fehler: [fehler] }, { status });

/** Ramonas volle Texte hochladen. Sie bleiben auf dem Server, nie im Repo oder in einem Spielstand. */
export async function POST(request: Request) {
  if (!(await darfWerkstattAendern())) {
    return NextResponse.json({ ok: false, error: "nur_chris", message: "Nur Chris darf hier etwas ändern." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > HOECHSTENS_BYTES) return abgelehnt(413, "Die Datei ist größer als 3 MB");
  try {
    const roh = await request.text();
    if (Buffer.byteLength(roh) > HOECHSTENS_BYTES) return abgelehnt(413, "Die Datei ist größer als 3 MB");
    let json: unknown;
    try {
      json = JSON.parse(roh);
    } catch {
      return abgelehnt(400, "Die Datei ist kein gültiges JSON");
    }
    const ergebnis = speichereRamonaOriginale(json);
    return ergebnis.ok
      ? NextResponse.json(ergebnis)
      : NextResponse.json({ ok: false, error: "nicht_gespeichert", fehler: ergebnis.fehler }, { status: 400 });
  } catch (grund) {
    console.error("werkstatt_originale_fehlgeschlagen", grund);
    return NextResponse.json({ ok: false, error: "werkstatt_originale_fehlgeschlagen" }, { status: 500 });
  }
}
