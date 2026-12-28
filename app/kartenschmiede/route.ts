export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { kartenZugriff } from "@/lib/kartenschmiede/besitzer";
import { kartenschmiedeDokument } from "@/lib/kartenschmiede/seite";

/** Die Kartenschmiede ist eine eigenständige HTML-Seite (apps/kartenschmiede), hinter demselben Login wie das Spiel. */
export async function GET(request: Request) {
  const zugriff = await kartenZugriff();
  if (zugriff === null) {
    // Relativ weiterleiten: request.url trägt hinter dem Reverse-Proxy die interne Adresse (http://0.0.0.0:3000),
    // eine absolute URL daraus schickte den Browser ins Leere.
    return new NextResponse(null, { status: 307, headers: { Location: "/login" } });
  }
  // Mitspielende bekommen die Spielleiter-Seite nie: sie enthält Szenarien und Kampagnentexte
  if (zugriff.rolle === "spieler") return new NextResponse(null, { status: 307, headers: { Location: "/kartenschmiede/spieler" } });
  const html = kartenschmiedeDokument();
  // ETag: ohne Änderung antwortet der Server mit 304 statt die ganze Seite (Schriften, Bilder) neu zu senden
  const etag = `"${createHash("sha1").update(html).digest("hex").slice(0, 20)}"`;
  const kopf = { ETag: etag, "Cache-Control": "private, no-cache" };
  if (request.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers: kopf });
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", ...kopf } });
}
