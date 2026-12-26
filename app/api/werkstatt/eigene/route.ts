export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { legeNeueAn } from "@/lib/werkstatt/eigene";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";

/** „Neue Figur“: legt eine leere eigene Figur in der Werkstatt-Ablage an, nie in einem Spielstand. */
export async function POST() {
  if (!(await darfWerkstattAendern())) {
    return NextResponse.json({ ok: false, error: "nur_chris", message: "Nur Chris darf hier etwas ändern." }, { status: 403 });
  }
  try {
    return NextResponse.json({ ok: true, eintrag: legeNeueAn("chris") });
  } catch (grund) {
    console.error("werkstatt_anlegen_fehlgeschlagen", grund);
    return NextResponse.json({ ok: false, error: "werkstatt_anlegen_fehlgeschlagen" }, { status: 500 });
  }
}
