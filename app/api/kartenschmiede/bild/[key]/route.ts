export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { kartenZugriff } from "@/lib/kartenschmiede/besitzer";
import { beispielBild } from "@/lib/kartenschmiede/seite";

/** Beispielbilder der Kartenschmiede, einzeln und dauerhaft zwischenspeicherbar (statt als Base64 in jeder Seite). */
export async function GET(_request: Request, kontext: { params: Promise<{ key: string }> }) {
  const zugriff = await kartenZugriff();
  if (zugriff === null) return new NextResponse(null, { status: 401 });
  // Die Beispielbilder gehören zu den Gegner-Vorlagen: nur Spielleitung
  if (zugriff.rolle === "spieler") return new NextResponse(null, { status: 403 });
  const { key } = await kontext.params;
  const bild = beispielBild(key);
  if (!bild) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(bild), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
