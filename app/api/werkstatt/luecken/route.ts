export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { ladeAlles } from "@/lib/werkstatt/eigene";
import { luecken } from "@/lib/werkstatt/luecken";

/** „Was fehlt uns?“: Zahlen aus dem Spieler-Bestand. Anmeldung prüft `proxy.ts`. */
export async function GET() {
  try {
    return NextResponse.json({ ok: true, luecken: luecken(ladeAlles().eintraege) });
  } catch (grund) {
    console.error("werkstatt_luecken_fehlgeschlagen", grund);
    return NextResponse.json({ ok: false, error: "werkstatt_luecken_fehlgeschlagen" }, { status: 500 });
  }
}
