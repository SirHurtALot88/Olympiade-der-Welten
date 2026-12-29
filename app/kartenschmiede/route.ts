export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { kartenZugriff } from "@/lib/kartenschmiede/besitzer";
import { kartenschmiedeAusgabe } from "@/lib/kartenschmiede/seite";

/** Die Kartenschmiede ist eine eigenständige HTML-Seite (apps/kartenschmiede), hinter demselben Login wie das Spiel. */
export async function GET(request: Request) {
  const zugriff = await kartenZugriff();
  if (zugriff === null) {
    // Relativ weiterleiten: request.url trägt hinter dem Reverse-Proxy die interne Adresse (http://0.0.0.0:3000),
    // eine absolute URL daraus schickte den Browser ins Leere.
    return new NextResponse(null, { status: 307, headers: { Location: "/login" } });
  }
  // Mitspielende bekommen eine Fassung ohne Szenarien, Gruppen, Spielmodus und Sammlung (deren Skripte tragen den Kampagnentext)
  const seite = kartenschmiedeAusgabe(zugriff.rolle === "spieler" ? "spieler" : "server");
  // ETag: ohne Änderung antwortet der Server mit 304 statt die ganze Seite (Schriften, Bilder) neu zu senden
  const kopf = { ETag: seite.etag, "Cache-Control": "private, no-cache", Vary: "Accept-Encoding" };
  if (request.headers.get("if-none-match") === seite.etag) return new NextResponse(null, { status: 304, headers: kopf });
  // Komprimiert wird von Next (gzip). Eine selbst vorab gepackte Fassung kam im Dev-Server doppelt komprimiert beim Browser an
  // (Content-Encoding ging verloren, die Seite war Zeichensalat); die ETag-304-Antwort spart den Großteil ohnehin.
  return new NextResponse(seite.html, { headers: { "Content-Type": "text/html; charset=utf-8", ...kopf } });
}
