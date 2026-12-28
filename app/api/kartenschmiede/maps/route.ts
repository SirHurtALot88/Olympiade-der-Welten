export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { kartenZugriff } from "@/lib/kartenschmiede/besitzer";
import { ladeSpielmodusMaps } from "@/lib/kartenschmiede/seite";

/** Spieldaten der Kampagnen-Maps für den Reiter „Spielen“: erst beim Öffnen des Reiters geladen, nicht mit jeder Seite. */
export async function GET(request: Request) {
  const zugriff = await kartenZugriff();
  if (zugriff === null) return NextResponse.json({ ok: false, error: "nicht_eingeloggt" }, { status: 401 });
  if (zugriff.rolle === "spieler") return NextResponse.json({ ok: false, error: "nur_spielleitung" }, { status: 403 });
  const koerper = JSON.stringify({ ok: true, maps: ladeSpielmodusMaps() });
  const etag = `"${createHash("sha1").update(koerper).digest("hex").slice(0, 20)}"`;
  const kopf = { ETag: etag, "Cache-Control": "private, no-cache" };
  if (request.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers: kopf });
  return new NextResponse(koerper, { headers: { "Content-Type": "application/json; charset=utf-8", ...kopf } });
}
