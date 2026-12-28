export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { kartenZugriff } from "@/lib/kartenschmiede/besitzer";
import { bedarfJeMap, listeSammlung } from "@/lib/kartenschmiede/sammlung";

/** Liste der Sammlung ohne Bilddaten, mit ETag: ohne Änderung kommt 304, die Seite bleibt schnell. */
export async function GET(request: Request) {
  const zugriff = await kartenZugriff();
  if (!zugriff) return NextResponse.json({ ok: false, error: "nicht_eingeloggt" }, { status: 401 });
  // Die Sammlung zeigt, welche Gegner-Minis es gibt und wo sie vorkommen: nur Spielleitung
  if (zugriff.rolle === "spieler") return NextResponse.json({ ok: false, error: "nur_spielleitung" }, { status: 403 });
  const minis = listeSammlung(zugriff.sammlung);
  const koerper = JSON.stringify({ ok: true, minis, bedarf: bedarfJeMap(minis) });
  const etag = `"${createHash("sha1").update(koerper).digest("hex").slice(0, 20)}"`;
  const kopf = { ETag: etag, "Cache-Control": "private, no-cache" };
  if (request.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers: kopf });
  return new NextResponse(koerper, { headers: { "Content-Type": "application/json; charset=utf-8", ...kopf } });
}
